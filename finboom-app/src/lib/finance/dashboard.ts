// Everything the Home screen shows, computed in one place from the same helpers the website's
// dashboard uses (see the website's app/dashboard/page.tsx), so the two never disagree.

import type { Account, Asset, Goal, Liability, PartyTransaction, Sip, SipPayment, Snapshot, Transaction } from "@/lib/types"
import { EXPENSE_CATEGORIES } from "@/lib/constants"
import { accountBalance, cashAndBankAccounts, isAccountMovement, summarizeCards } from "@/lib/finance/accounts"
import { goalProgressPct } from "@/lib/finance/goals"
import { monthKeyFromDate, sipsDueRestOfMonth, sipStatusForMonth, transactionsInMonth } from "@/lib/finance/monthly-cashflow"
import { computeNetWorth } from "@/lib/finance/net-worth"
import { netWorthComparableTo } from "@/lib/finance/net-worth-baseline"
import { partyNetBalances, receivableDueInWindow } from "@/lib/finance/parties"

const EXPENSE_LABELS = new Map<string, string>(EXPENSE_CATEGORIES.map((c) => [c.id, c.label]))

/** Today as YYYY-MM-DD in the device's local time (a bare Date string would be UTC). */
export function localISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export interface DashboardInput {
  assets: Asset[]
  liabilities: Liability[]
  accounts: Account[]
  transactions: Transaction[]
  snapshots: Snapshot[]
  partyTransactions: PartyTransaction[]
  goals: Goal[]
  sips: Sip[]
  sipPayments: SipPayment[]
  now?: Date
}

export function buildDashboard(input: DashboardInput) {
  const { assets, liabilities, accounts, transactions, snapshots, partyTransactions, goals, sips, sipPayments } = input
  const now = input.now ?? new Date()
  const today = localISO(now)
  const monthKey = today.slice(0, 7)

  const wealth = computeNetWorth({ assets, liabilities, accounts, transactions })

  // "Last month" baseline: the newest snapshot dated before the current month. Divide by |prev| so
  // an improving negative net worth does not read as a decline.
  const prevSnapshot =
    [...snapshots]
      .sort((a, b) => ((a.snapshot_date || "") < (b.snapshot_date || "") ? 1 : -1))
      .find((s) => (s.snapshot_date || "").slice(0, 7) < monthKey) ?? null
  const prevNetWorth = prevSnapshot ? Number(prevSnapshot.net_worth) : 0
  const comparable = netWorthComparableTo(wealth, prevSnapshot)
  const netWorthChangePct = prevNetWorth !== 0 ? ((comparable - prevNetWorth) / Math.abs(prevNetWorth)) * 100 : null

  // Cash & bank and card dues.
  const cashAccounts = cashAndBankAccounts(accounts).map((account) => ({
    account,
    balance: accountBalance(account, transactions),
  }))
  const cardSummary = summarizeCards(accounts, transactions, now)
  const loanCount = liabilities.filter((l) => l.liability_type !== "credit_card").length
  const legacyCardDues = liabilities
    .filter((l) => l.liability_type === "credit_card")
    .reduce((s, l) => s + Number(l.outstanding_amount), 0)

  // Parties: rows carry no profile_id, so scope them through the linked transaction.
  const profileTxIds = new Set(transactions.map((t) => t.id))
  const scopedParty = partyTransactions.filter(
    (tx) => !tx.linked_transaction_id || profileTxIds.has(tx.linked_transaction_id),
  )
  const totalReceivable = Array.from(partyNetBalances(scopedParty).values())
    .filter((b) => b > 0)
    .reduce((s, b) => s + b, 0)
  const in30 = new Date(now)
  in30.setDate(in30.getDate() + 30)
  const receivableIn30 = receivableDueInWindow(scopedParty, today, localISO(in30))

  // SIPs still to be debited this month.
  const { unpaid } = sipStatusForMonth(sips, sipPayments, monthKey, transactions)
  const sipsDue = sipsDueRestOfMonth(unpaid, now)

  // Spending: month to date vs the whole of last month; transfers and adjustments are not spending.
  const lastKey = monthKeyFromDate(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  const expenses = transactions.filter((t) => t.type === "expense" && !isAccountMovement(t))
  const thisMonth = transactionsInMonth(expenses, monthKey).filter((t) => t.date <= today)
  const lastMonth = transactionsInMonth(expenses, lastKey)
  const byCategory = new Map<string, number>()
  for (const t of thisMonth) byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + Number(t.amount))
  const topCategories = Array.from(byCategory.entries())
    .map(([id, value]) => ({ name: EXPENSE_LABELS.get(id) ?? id, value }))
    .sort((a, b) => b.value - a.value)
  const spendThis = thisMonth.reduce((s, t) => s + Number(t.amount), 0)
  const spendLast = lastMonth.reduce((s, t) => s + Number(t.amount), 0)
  const spendChangePct = spendLast > 0 ? ((spendThis - spendLast) / spendLast) * 100 : null

  return {
    wealth,
    netWorthChangePct,
    investmentCount: assets.length,
    cashAccounts,
    cards: cardSummary,
    cardDuesShown: wealth.cardDues + legacyCardDues,
    loanCount,
    totalReceivable,
    receivableIn30,
    sipsDue,
    spending: { total: spendThis, changePct: spendChangePct, top: topCategories },
    goals: goals.slice(0, 3).map((g) => ({ goal: g, progress: goalProgressPct(g, assets) })),
  }
}
