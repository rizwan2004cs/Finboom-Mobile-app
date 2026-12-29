// The compact snapshot of the user's data sent to the assistant, and the read-only lookups it may
// request. Pure functions over rows already on the device, ported from the website's assistant so
// both apps give the model identical context. The model only ever sees this snapshot; it has no
// database access.

import { ADJUSTMENT_CATEGORY, TRANSFER_CATEGORY } from "@/lib/constants"
import {
  accountBalance, cashAndBankAccounts, isAccountMovement, summarizeCards,
} from "@/lib/finance/accounts"
import { sipStatusForMonth, sumCashflow, transactionsInMonth } from "@/lib/finance/monthly-cashflow"
import { partyNetBalances } from "@/lib/finance/parties"
import type {
  Account, Asset, Budget, Party, PartyTransaction, Sip, SipPayment, Transaction,
} from "@/lib/types"
import type { AssistantAction, AssistantContext } from "./actions"

export interface AssistantData {
  accounts: Account[]
  parties: Party[]
  assets: Asset[]
  /** This month's budget rows. */
  budgets: Budget[]
  /** Every transaction on the device (account balances need the full history). */
  transactions: Transaction[]
  partyTransactions: PartyTransaction[]
  sips: Sip[]
  sipPayments: SipPayment[]
}

// Parties are household-level (no profile_id); an entry belongs to a profile through the transaction it
// created. Legacy rows without a link are kept so they show under every profile instead of vanishing.
export function scopePartyTxToProfile<T extends Pick<PartyTransaction, "linked_transaction_id">>(
  partyTx: T[],
  profileTxIds: Set<string>,
): T[] {
  return partyTx.filter((t) => !t.linked_transaction_id || profileTxIds.has(t.linked_transaction_id))
}

// How a transaction is tied to something else: the model must not edit transfer legs or adjustments,
// and party/SIP links carry cascade logic.
function linkKind(
  t: Transaction,
  partyLinked: Set<string>,
  sipLinked: Set<string>,
): "party" | "sip" | "transfer" | "adjustment" | undefined {
  if (t.transfer_group_id || t.category === TRANSFER_CATEGORY) return "transfer"
  if (t.category === ADJUSTMENT_CATEGORY) return "adjustment"
  if (partyLinked.has(t.id)) return "party"
  if (sipLinked.has(t.id)) return "sip"
  return undefined
}

export function buildAssistantContext(
  d: AssistantData,
  opts: { profileId: string; today: string; defaultAccountId?: string },
): AssistantContext {
  const { profileId: pid, today } = opts
  const month = today.slice(0, 7)

  const profileAccounts = d.accounts.filter((a) => a.profile_id === pid)
  const profileTx = d.transactions.filter((t) => t.profile_id === pid)
  const profileSips = d.sips.filter((s) => s.profile_id === pid)
  const profileAssets = d.assets.filter((a) => a.profile_id === pid)

  // Month to date, real cashflow only: the same window and filter the Transactions summary uses.
  const monthTx = transactionsInMonth(profileTx, month).filter((t) => t.date <= today)
  const { income: incomeTotal, expense: expenseTotal } = sumCashflow(monthTx)
  const expenseByCategory: Record<string, number> = {}
  for (const t of monthTx) {
    if (t.type !== "expense" || isAccountMovement(t)) continue
    expenseByCategory[t.category] = (expenseByCategory[t.category] ?? 0) + Number(t.amount)
  }

  const profileTxIds = new Set(profileTx.map((t) => t.id))
  const balanceByParty = partyNetBalances(scopePartyTxToProfile(d.partyTransactions, profileTxIds))
  const partyLinked = new Set(d.partyTransactions.map((t) => t.linked_transaction_id).filter((x): x is string => !!x))
  const sipLinked = new Set(d.sipPayments.map((p) => p.transaction_id).filter((x): x is string => !!x))
  const sipStatus = sipStatusForMonth(profileSips, d.sipPayments, month, profileTx)
  const cards = summarizeCards(profileAccounts, d.transactions)
  const cardById = new Map(cards.cards.map((c) => [c.account.id, c]))

  return {
    today,
    month,
    accounts: profileAccounts.map((a) => {
      const card = cardById.get(a.id)
      return {
        id: a.id,
        name: a.name,
        type: a.type,
        balance: card ? card.balance : accountBalance(a, d.transactions),
        opening_date: a.opening_date,
        ...(card ? { outstanding: card.outstanding, available: card.available, dueDate: card.dueDate } : {}),
      }
    }),
    defaultAccountId: opts.defaultAccountId || undefined,
    parties: d.parties.map((p) => ({ id: p.id, name: p.name, balance: balanceByParty.get(p.id) ?? 0 })),
    assets: profileAssets.map((a) => ({
      id: a.id,
      name: a.name,
      asset_class: a.asset_class,
      current_value: Number(a.current_value),
    })),
    budgets: d.budgets
      .filter((b) => b.profile_id === pid && b.month === month)
      .map((b) => ({ category: b.category, amount: Number(b.amount) })),
    sips: profileSips
      .filter((s) => s.active)
      .map((s) => ({
        id: s.id,
        name: s.name,
        amount: Number(s.amount),
        paidThisMonth: sipStatus.paidIds.has(s.id),
        skippedThisMonth: sipStatus.skippedIds.has(s.id),
      })),
    recentTransactions: [...profileTx]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 25)
      .map((t) => {
        const linked = linkKind(t, partyLinked, sipLinked)
        return {
          id: t.id,
          type: t.type,
          amount: Number(t.amount),
          category: t.category,
          description: t.description || undefined,
          date: t.date,
          ...(linked ? { linked } : {}),
        }
      }),
    stats: {
      incomeTotal,
      expenseTotal,
      expenseByCategory,
      totalAssetValue: profileAssets.reduce((s, a) => s + Number(a.current_value), 0),
      // Money actually held: cards are dues, not cash.
      totalAccountBalance: cashAndBankAccounts(profileAccounts).reduce((s, a) => s + accountBalance(a, d.transactions), 0),
      cardDues: cards.totalOutstanding,
    },
  }
}

/** Read-only lookups the model can ask for beyond the standing snapshot. Never needs confirmation. */
export function runAssistantQuery(
  d: AssistantData,
  q: Extract<AssistantAction, { kind: "query" }>,
  opts: { profileId: string; today: string },
): unknown {
  const { profileId: pid, today } = opts
  if (q.scope === "party_ledger") {
    const profileTxIds = new Set(d.transactions.filter((t) => t.profile_id === pid).map((t) => t.id))
    const rows = d.partyTransactions.filter((t) => t.party_id === q.party_id)
    const txs = scopePartyTxToProfile(rows, profileTxIds)
    const netOwedToUser = partyNetBalances(txs).get(q.party_id!) ?? 0
    const entries = [...txs]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((t) => ({ date: t.date, type: t.type, amount: Number(t.amount), due_date: t.due_date ?? null }))
    return { scope: "party_ledger", netOwedToUser, entries: entries.slice(-20) }
  }

  const from = q.date_from ?? `${Number(today.slice(0, 4)) - 1}${today.slice(4, 10)}`
  const to = q.date_to ?? today
  const matched = d.transactions.filter(
    (t) =>
      t.profile_id === pid &&
      t.date >= from &&
      t.date <= to &&
      (!q.category || t.category === q.category) &&
      (!q.type || t.type === q.type),
  )
  // Transfers and adjustments are not spending or earning; keep income and expense apart so "how much
  // did I spend" is never an income + expense sum.
  const real = matched.filter((t) => !isAccountMovement(t))
  const { income, expense, surplus } = sumCashflow(real)
  const incomeByCategory: Record<string, number> = {}
  const expenseByCategory: Record<string, number> = {}
  for (const t of real) {
    const map = t.type === "income" ? incomeByCategory : expenseByCategory
    map[t.category] = (map[t.category] ?? 0) + Number(t.amount)
  }
  const sample = [...real]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10)
    .map((t) => ({
      id: t.id,
      date: t.date,
      type: t.type,
      amount: Number(t.amount),
      category: t.category,
      description: t.description ?? null,
    }))
  return {
    scope: "transactions",
    from,
    to,
    count: real.length,
    income,
    expense,
    surplus,
    incomeByCategory,
    expenseByCategory,
    movementsExcluded: matched.length - real.length,
    sample,
  }
}
