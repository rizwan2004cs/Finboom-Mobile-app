// EMI-to-income and which loan to clear first, with the website's thresholds.

import { isAccountMovement } from "@/lib/finance/accounts"
import type { Liability, Transaction } from "@/lib/types"

type Tx = Pick<Transaction, "type" | "category" | "amount" | "date">

export function loanInsights(liabilities: Liability[], transactions: Tx[], now: Date = new Date()) {
  // Average over the last six months, counting only months that had income.
  const start = new Date(now.getFullYear(), now.getMonth() - 5, 1)
  const from = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-01`
  const income = transactions.filter((x) => x.type === "income" && !isAccountMovement(x) && x.date >= from)
  const months = new Set(income.map((x) => x.date.slice(0, 7))).size
  const monthlyIncome = months ? income.reduce((s, x) => s + Number(x.amount), 0) / months : 0
  const emi = liabilities.reduce((s, l) => s + (Number(l.emi_amount) || 0), 0)
  const ratio = monthlyIncome > 0 ? (emi / monthlyIncome) * 100 : null
  const payoff = liabilities
    .filter((l) => Number(l.outstanding_amount) > 0 && Number(l.interest_rate) > 0)
    .sort((a, b) => Number(b.interest_rate) - Number(a.interest_rate))
  return { ratio, emi, monthlyIncome, payoff, level: ratio === null ? null : ratio > 40 ? "Stretched" : ratio > 30 ? "Manageable" : "Comfortable" }
}
