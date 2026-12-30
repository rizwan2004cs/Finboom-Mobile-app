// Budget maths shared by the Budget screen and its tests. Transfers and balance adjustments are never spending.

import { isAccountMovement } from "@/lib/finance/accounts"
import type { Transaction } from "@/lib/types"

type Tx = Pick<Transaction, "type" | "category" | "amount" | "date">

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}

const isSpend = (tx: Tx) => tx.type === "expense" && !isAccountMovement(tx)

export function spendByCategory(transactions: Tx[], month: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const tx of transactions) if (isSpend(tx) && tx.date?.startsWith(month)) out[tx.category] = (out[tx.category] ?? 0) + Number(tx.amount)
  return out
}

/** Average spend per category over the three months before `month`, counting only months that had any, rounded up to ₹500. */
export function suggestBudgets(transactions: Tx[], month: string): { category: string; amount: number }[] {
  const from = shiftMonth(month, -3)
  const seen = new Map<string, { total: number; months: Set<string> }>()
  for (const tx of transactions) {
    const key = tx.date?.slice(0, 7) ?? ""
    if (!isSpend(tx) || key < from || key >= month) continue
    const e = seen.get(tx.category) ?? { total: 0, months: new Set<string>() }
    e.total += Number(tx.amount)
    e.months.add(key)
    seen.set(tx.category, e)
  }
  return [...seen]
    .map(([category, { total, months }]) => ({ category, amount: Math.ceil(total / months.size / 500) * 500 }))
    .filter((r) => r.amount > 0)
}
