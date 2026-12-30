// Carries out an assistant action the user confirmed. It goes through the same offline-first writes the
// manual forms use, with the same guards (valid category, no future date, not before the account's
// opening date, no overdraft or over-limit), so the assistant can never write what a form would refuse.

import AsyncStorage from "@react-native-async-storage/async-storage"
import { deleteRow, fetchTable, getAll, insertRow, updateRow } from "@/lib/offline"
import { isAccountMovement } from "@/lib/finance/accounts"
import { deleteTransactionWithLinks } from "@/lib/finance/delete-transaction"
import { markSipPaid, unmarkSip } from "@/lib/finance/sip-payments"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { lastAccountKey } from "@/lib/accounts/transaction-account"
import { isValidCategoryFor, spendGuardFor, transactionDateError } from "@/lib/finance/transaction-guard"
import type { Account, Asset, Budget, Party, PartyTransaction, Sip, SipPayment, Transaction } from "@/lib/types"
import type { AssistantAction } from "./actions"

export type PendingAction = AssistantAction & { summary: string }

export type UndoPlan =
  | { type: "delete"; rows: Array<{ table: string; id: string }> }
  | { type: "revert"; targets: Array<{ table: string; id: string; prev: Record<string, unknown> }> }
  | { type: "restore"; rows: Array<{ table: string; row: Record<string, unknown> }> }
  | { type: "sip_unmark"; payment: SipPayment }

type GetToken = () => Promise<string | null>

export async function executeAssistantAction(
  action: PendingAction,
  who: { userId: string; profileId: string; getToken: GetToken },
): Promise<{ receipt: string; undo: UndoPlan }> {
  const { userId: uid, profileId: pid } = who

  // Resolve a model-supplied account id against THIS profile's accounts. A hallucinated or other-profile
  // id must never be written, so unknown ids are rejected.
  async function resolveAccount(accountId: string | null | undefined) {
    const [accounts, allTx] = await Promise.all([
      fetchTable<Account>("accounts", uid),
      fetchTable<Transaction>("transactions", uid),
    ])
    if (!accountId) return { account: undefined, allTx }
    const account = accounts.find((a) => a.id === accountId && a.profile_id === pid)
    if (!account) throw new Error("That account isn't on this profile: pick one from the list.")
    return { account, allTx }
  }

  const rememberAccount = (id: string) => AsyncStorage.setItem(lastAccountKey(pid), id).catch(() => {})

  if (action.kind === "add_transaction") {
    if (!isValidCategoryFor(action.type, action.category)) {
      throw new Error("That category can't be used for a regular transaction.")
    }
    const { account, allTx } = await resolveAccount(action.account_id)
    const dateError = transactionDateError(action.date, account)
    if (dateError) throw new Error(dateError)
    if (action.type === "expense" && account) {
      const guard = spendGuardFor(account, allTx, action.amount)
      if (guard) throw new Error(guard)
    }
    const { data, error } = await insertRow<{ id: string }>("transactions", {
      user_id: uid,
      profile_id: pid,
      type: action.type,
      category: action.category,
      amount: action.amount,
      description: action.description || null,
      date: action.date,
      currency: "INR",
      account_id: action.account_id ?? null,
    })
    if (error || !data) throw new Error(error || "Insert failed")
    if (account) await rememberAccount(account.id)
    return { receipt: `Added ${action.summary}`, undo: { type: "delete", rows: [{ table: "transactions", id: data.id }] } }
  }

  if (action.kind === "add_party_transaction") {
    const moneyOut = action.type === "lent" || action.type === "paid_back"
    // Guards run before anything is written, so a rejection leaves no half-recorded entry behind.
    const { account, allTx } = await resolveAccount(action.account_id)
    const dateError = transactionDateError(action.date, account)
    if (dateError) throw new Error(dateError)
    if (moneyOut && account) {
      const guard = spendGuardFor(account, allTx, action.amount)
      if (guard) throw new Error(guard)
    }

    let partyId = action.party_id
    const created: Array<{ table: string; id: string }> = []
    let partyName = partyId ? ((await fetchTable<Party>("parties", uid)).find((p) => p.id === partyId)?.name ?? "") : ""
    if (!partyId) {
      const { data, error } = await insertRow<{ id: string }>("parties", { user_id: uid, name: action.new_party_name!.trim() })
      if (error || !data) throw new Error(error || "Could not create party")
      partyId = data.id
      partyName = action.new_party_name!.trim()
      created.push({ table: "parties", id: data.id })
    }
    const { data: pt, error: ptError } = await insertRow<{ id: string }>("party_transactions", {
      user_id: uid,
      party_id: partyId,
      type: action.type,
      amount: action.amount,
      currency: "INR",
      date: action.date,
      due_date: action.due_date || null,
      notes: action.notes || null,
    })
    if (ptError || !pt) throw new Error(ptError || "Insert failed")
    created.push({ table: "party_transactions", id: pt.id })

    // Auto-create the linked income/expense so cash-flow views stay consistent, as the party form does.
    const name = partyName || "Party"
    const descriptions = {
      received_back: `Received back from ${name}`,
      paid_back: `Paid back to ${name}`,
      lent: `Lent to ${name}`,
      borrowed: `Borrowed from ${name}`,
    }
    const { data: tx } = await insertRow<{ id: string }>("transactions", {
      user_id: uid,
      profile_id: pid,
      type: moneyOut ? "expense" : "income",
      category: "other",
      amount: action.amount,
      description: descriptions[action.type],
      date: action.date,
      currency: "INR",
      account_id: account?.id ?? null,
    })
    if (tx) {
      created.push({ table: "transactions", id: tx.id })
      await updateRow("party_transactions", pt.id, { linked_transaction_id: tx.id })
    }
    if (account) await rememberAccount(account.id)
    return { receipt: `Recorded ${action.summary}`, undo: { type: "delete", rows: created.reverse() } }
  }

  if (action.kind === "add_asset") {
    const { data, error } = await insertRow<{ id: string }>("assets", {
      user_id: uid,
      profile_id: pid,
      name: action.name.trim(),
      asset_class: action.asset_class,
      current_value: action.current_value,
      invested_value: action.invested_value ?? action.current_value,
      currency: "INR",
    })
    if (error || !data) throw new Error(error || "Insert failed")
    return { receipt: `Added ${action.summary}`, undo: { type: "delete", rows: [{ table: "assets", id: data.id }] } }
  }

  if (action.kind === "update_asset") {
    const current = (await fetchTable<Asset>("assets", uid)).find((a) => a.id === action.asset_id)
    if (!current) throw new Error("That asset no longer exists.")
    const patch: Record<string, unknown> = {}
    if (action.current_value !== undefined) patch.current_value = action.current_value
    if (action.invested_value !== undefined) patch.invested_value = action.invested_value
    const { error } = await updateRow("assets", action.asset_id, patch)
    if (error) throw new Error(error)
    return {
      receipt: `Updated ${action.summary}`,
      undo: {
        type: "revert",
        targets: [{
          table: "assets",
          id: action.asset_id,
          prev: { current_value: Number(current.current_value), invested_value: Number(current.invested_value) },
        }],
      },
    }
  }

  if (action.kind === "set_budget") {
    // Update the month's row when it exists, else insert.
    const budgets = await fetchTable<Budget>("budgets", uid, { filters: [{ column: "month", op: "eq", value: action.month }] })
    const existing = budgets.find((b) => b.profile_id === pid && b.category === action.category)
    if (existing) {
      const { error } = await updateRow("budgets", existing.id, { amount: action.amount })
      if (error) throw new Error(error)
      return {
        receipt: `Set ${action.summary}`,
        undo: { type: "revert", targets: [{ table: "budgets", id: existing.id, prev: { amount: Number(existing.amount) } }] },
      }
    }
    const { data, error } = await insertRow<{ id: string }>("budgets", {
      user_id: uid,
      profile_id: pid,
      month: action.month,
      category: action.category,
      amount: action.amount,
    })
    if (error || !data) throw new Error(error || "Insert failed")
    return { receipt: `Set ${action.summary}`, undo: { type: "delete", rows: [{ table: "budgets", id: data.id }] } }
  }

  if (action.kind === "update_transaction" || action.kind === "delete_transaction") {
    const current = (await fetchTable<Transaction>("transactions", uid)).find((x) => x.id === action.transaction_id && x.profile_id === pid)
    if (!current) throw new Error("That transaction no longer exists.")
    const isSip = (await getAll<SipPayment>("sip_payments")).some((p) => p.transaction_id === current.id)

    if (action.kind === "delete_transaction") {
      const result = await deleteTransactionWithLinks(uid, current)
      if (result.error && result.deleted.length === 0) throw new Error(result.error)
      const notes = [
        result.deleted.length > 1 && "both sides of the transfer removed",
        result.deletedPartyTransactions.length > 0 && "linked party entry removed",
        isSip && "SIP no longer marked paid for that month",
        result.error && `some rows could not be removed: ${result.error}`,
      ].filter(Boolean)
      return {
        receipt: `Deleted ${action.summary}${notes.length ? ` (${notes.join("; ")})` : ""}`,
        undo: {
          type: "restore",
          rows: [
            ...result.deleted.map((row) => ({ table: "transactions", row: { ...row } as Record<string, unknown> })),
            ...result.deletedPartyTransactions.map((row) => ({ table: "party_transactions", row: { ...row } as Record<string, unknown> })),
          ],
        },
      }
    }

    // One side of a transfer, a balance adjustment or a SIP payment can't be edited alone without breaking the other half.
    if (current.transfer_group_id || isAccountMovement(current)) throw new Error("Transfers and balance adjustments are managed from Cash & Bank.")
    if (isSip) throw new Error("That transaction is a SIP payment. Delete it to unmark the SIP, then mark it paid again.")
    const party = (await fetchTable<PartyTransaction>("party_transactions", uid)).find((p) => p.linked_transaction_id === current.id)
    if (party && action.type !== undefined && action.type !== current.type) {
      throw new Error("This transaction belongs to a party entry, so it can't switch between income and expense.")
    }
    const patch: Record<string, unknown> = {}
    const prev: Record<string, unknown> = {}
    for (const key of ["amount", "category", "type", "description", "date"] as const) {
      if (action[key] === undefined) continue
      patch[key] = action[key]
      prev[key] = current[key] ?? null
    }
    const next = { ...current, ...patch } as Transaction
    if (!isValidCategoryFor(next.type, next.category)) throw new Error(`"${next.category}" isn't a valid ${next.type} category.`)
    const { account, allTx } = await resolveAccount(current.account_id)
    const problem = transactionDateError(next.date, account)
      ?? (next.type === "expense" && account ? spendGuardFor(account, allTx, Number(next.amount), current.id) : null)
    if (problem) throw new Error(problem)
    const { error } = await updateRow("transactions", current.id, patch)
    if (error) throw new Error(error)
    const targets = [{ table: "transactions", id: current.id, prev }]
    // Keep the party ledger in step when the amount or date changes.
    if (party && (action.amount !== undefined || action.date !== undefined)) {
      const partyPatch = { ...(action.amount !== undefined ? { amount: Number(next.amount) } : {}), ...(action.date !== undefined ? { date: next.date } : {}) }
      const res = await updateRow("party_transactions", party.id, partyPatch)
      if (!res.error) targets.push({ table: "party_transactions", id: party.id, prev: { amount: Number(party.amount), date: party.date } })
    }
    return { receipt: `Updated ${action.summary}${targets.length > 1 ? " (party entry updated too)" : ""}`, undo: { type: "revert", targets } }
  }

  if (action.kind === "mark_sip_paid") {
    const sip = (await fetchTable<Sip>("sips", uid)).find((s) => s.id === action.sip_id && s.profile_id === pid)
    if (!sip) throw new Error("That SIP no longer exists.")
    const problem = await markSipPaid(who.getToken, sip, action.month, todayLocalISO(), true) // strict: undoing an earlier payment would delete it
    if (problem) throw new Error(problem)
    const payment = (await getAll<SipPayment>("sip_payments")).find((p) => p.sip_id === sip.id && p.month === action.month)
    if (!payment) throw new Error("The SIP was marked paid, but the app couldn't read it back. Pull down to refresh.")
    return { receipt: `Marked ${action.summary}`, undo: { type: "sip_unmark", payment } }
  }

  throw new Error("This doesn't need confirmation.")
}

/** Throws if any part could not be undone, so the chat never says "Undone" when it wasn't. */
export async function undoAssistantAction(plan: UndoPlan, getToken: GetToken): Promise<void> {
  const check = ({ error }: { error: string | null }) => { if (error) throw new Error(error) }
  if (plan.type === "delete") for (const row of plan.rows) check(await deleteRow(row.table, row.id))
  else if (plan.type === "restore") for (const r of plan.rows) check(await insertRow(r.table, r.row))
  else if (plan.type === "sip_unmark") check({ error: await unmarkSip(getToken, plan.payment) })
  else for (const x of plan.targets) check(await updateRow(x.table, x.id, x.prev))
}
