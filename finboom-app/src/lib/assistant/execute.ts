// Carries out an assistant action the user confirmed. It goes through the same offline-first writes the
// manual forms use, with the same guards (valid category, no future date, not before the account's
// opening date, no overdraft or over-limit), so the assistant can never write what a form would refuse.
// Edit/delete of existing transactions and marking SIPs paid are not in the app yet.

import AsyncStorage from "@react-native-async-storage/async-storage"
import { deleteRow, fetchTable, insertRow, updateRow } from "@/lib/offline"
import { lastAccountKey } from "@/lib/accounts/transaction-account"
import { isValidCategoryFor, spendGuardFor, transactionDateError } from "@/lib/finance/transaction-guard"
import type { Account, Asset, Budget, Party, Transaction } from "@/lib/types"
import type { AssistantAction } from "./actions"

export type PendingAction = AssistantAction & { summary: string }

export type UndoPlan =
  | { type: "delete"; rows: Array<{ table: string; id: string }> }
  | { type: "revert"; targets: Array<{ table: string; id: string; prev: Record<string, unknown> }> }

export const UNSUPPORTED_MESSAGE =
  "I can't do that in the app yet. Open FinBoom on the website for that."

export async function executeAssistantAction(
  action: PendingAction,
  who: { userId: string; profileId: string },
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

  if (action.kind === "query" || action.kind === "navigate") throw new Error("This doesn't need confirmation.")
  throw new Error(UNSUPPORTED_MESSAGE)
}

export async function undoAssistantAction(plan: UndoPlan): Promise<void> {
  if (plan.type === "delete") {
    for (const row of plan.rows) await deleteRow(row.table, row.id)
  } else {
    for (const t of plan.targets) await updateRow(t.table, t.id, t.prev)
  }
}
