// Builds the statement and export files. Same figures as the website: an account statement lists every
// movement so opening + in - out = closing; totals for "all transactions" leave out transfers.

import { ACCOUNT_MOVEMENT_CATEGORIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants"
import { accountLedger, isAccountMovement, isCreditCard } from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

const LABELS: Record<string, string> = Object.fromEntries(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, ...ACCOUNT_MOVEMENT_CATEGORIES].map((c) => [c.id, c.label]),
)

export interface StatementRow { date: string; description: string; debit: number; credit: number; balance?: number }
export interface Statement {
  heading: string
  rows: StatementRow[]
  totalIn: number
  totalOut: number
  opening?: number
  closing?: number
  categories: { name: string; income: number; expense: number }[]
}

function categorySummary(txs: Transaction[]) {
  const map = new Map<string, { income: number; expense: number }>()
  for (const x of txs) {
    if (isAccountMovement(x)) continue
    const name = LABELS[x.category] ?? x.category
    const e = map.get(name) ?? { income: 0, expense: 0 }
    e[x.type === "income" ? "income" : "expense"] += Number(x.amount)
    map.set(name, e)
  }
  return [...map].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.income + b.expense - (a.income + a.expense))
}

const row = (x: Transaction, balance?: number): StatementRow => ({
  date: x.date,
  description: x.description || LABELS[x.category] || x.category,
  debit: x.type === "expense" ? Number(x.amount) : 0,
  credit: x.type === "income" ? Number(x.amount) : 0,
  balance,
})

export function buildStatement(transactions: Transaction[], from: string, to: string, account?: Account): Statement {
  if (account) {
    // The whole ledger first, so running balances are right, then only the period.
    const ledger = accountLedger(account, transactions).slice().reverse()
    const before = ledger.filter((r) => r.transaction.date < from)
    const inside = ledger.filter((r) => r.transaction.date >= from && r.transaction.date <= to)
    const opening = before.length ? before[before.length - 1].balanceAfter : Number(account.opening_balance)
    const rows = inside.map((r) => row(r.transaction, r.balanceAfter))
    return {
      heading: `${account.name}: ${isCreditCard(account) ? "Card" : "Account"} Statement`,
      rows,
      opening,
      closing: inside.length ? inside[inside.length - 1].balanceAfter : opening,
      totalIn: rows.reduce((s, r) => s + r.credit, 0),
      totalOut: rows.reduce((s, r) => s + r.debit, 0),
      categories: categorySummary(inside.map((r) => r.transaction)),
    }
  }
  const inside = transactions.filter((x) => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date))
  const real = inside.filter((x) => !isAccountMovement(x))
  const sum = (type: string) => real.reduce((s, x) => s + (x.type === type ? Number(x.amount) : 0), 0)
  return { heading: "Transactions Statement", rows: inside.map((x) => row(x)), totalIn: sum("income"), totalOut: sum("expense"), categories: categorySummary(inside) }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export function statementHtml(s: Statement, profile: string, period: string): string {
  const withBalance = s.opening !== undefined
  const cell = (n: number) => `<td class="n">${n ? inr(n) : ""}</td>`
  const total = (label: string, n: number) => `<div><small>${label}</small><b>${inr(n)}</b></div>`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page{margin:32px}body{font-family:sans-serif;color:#1E2A36;font-size:11px}h1{font-size:20px;margin:0}p{color:#66717C;margin:4px 0 16px}
.t{display:flex;gap:28px;border:1px solid #D9DEE3;border-radius:8px;padding:12px 16px;margin-bottom:18px}.t small{display:block;color:#66717C}.t b{font-size:14px}
table{width:100%;border-collapse:collapse;margin-bottom:22px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #E4E8EC}th{color:#66717C;font-weight:600}
.n{text-align:right;white-space:nowrap}tr{page-break-inside:avoid}thead{display:table-header-group}h2{font-size:14px}</style></head><body>
<h1>${esc(s.heading)}</h1><p>FinBoom · ${esc(profile)} · ${esc(period)}</p>
<div class="t">${withBalance ? total("Opening", s.opening!) : ""}${total("Money in", s.totalIn)}${total("Money out", s.totalOut)}${withBalance ? total("Closing", s.closing!) : ""}</div>
<table><thead><tr><th>Date</th><th>Description</th><th class="n">Out</th><th class="n">In</th>${withBalance ? '<th class="n">Balance</th>' : ""}</tr></thead><tbody>
${s.rows.map((r) => `<tr><td>${r.date}</td><td>${esc(r.description)}</td>${cell(r.debit)}${cell(r.credit)}${withBalance ? `<td class="n">${inr(r.balance ?? 0)}</td>` : ""}</tr>`).join("") || '<tr><td colspan="5">No transactions in this period.</td></tr>'}
</tbody></table>${s.categories.length ? `<h2>By category</h2><table><thead><tr><th>Category</th><th class="n">Out</th><th class="n">In</th></tr></thead><tbody>
${s.categories.map((c) => `<tr><td>${esc(c.name)}</td>${cell(c.expense)}${cell(c.income)}</tr>`).join("")}</tbody></table>` : ""}</body></html>`
}

/** One CSV with a section per table. Cells a spreadsheet would run as a formula are defused. */
export function toCsv(tables: Record<string, object[]>): string {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : typeof v === "object" ? JSON.stringify(v) : String(v)
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return Object.entries(tables)
    .filter(([, rows]) => rows.length)
    .map(([name, rows]) => {
      const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))]
      return [`# ${name}`, cols.join(","), ...rows.map((r) => cols.map((c) => cell((r as Record<string, unknown>)[c])).join(","))].join("\n")
    })
    .join("\n\n")
}
