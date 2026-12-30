// Statements must reconcile (opening + in - out = closing) and exports must stay safe to open.
import { buildStatement, statementHtml, toCsv } from "./statement.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }
const bank: any = { id: "b", name: "SBI", type: "bank", opening_balance: 1000, opening_date: "2026-01-01" }
const tx = (id: string, date: string, type: string, amount: number, category = "food", account_id: string | null = "b"): any => ({ id, date, type, amount, category, account_id, created_at: date })
const all = [tx("1", "2026-10-05", "income", 500, "salary"), tx("2", "2026-11-05", "expense", 200), tx("3", "2026-11-09", "expense", 300, "transfer"), tx("4", "2026-12-01", "expense", 50), tx("5", "2026-11-10", "expense", 70, "food", null)]

const a = buildStatement(all, "2026-11-01", "2026-11-30", bank)
ok("opening is the balance before the period", a.opening === 1500)
ok("closing includes transfers", a.closing === 1000)
ok("opening + in - out = closing", a.opening! + a.totalIn - a.totalOut === a.closing)
ok("only this account's rows in the period", a.rows.length === 2)
const q = buildStatement(all, "2026-02-01", "2026-02-28", bank)
ok("a quiet period keeps the balance", q.opening === 1000 && q.closing === 1000 && q.rows.length === 0)
const p = buildStatement(all, "2026-11-01", "2026-11-30")
ok("overall totals leave out transfers", p.totalOut === 270 && p.rows.length === 3 && p.opening === undefined)
ok("html escapes descriptions", !statementHtml({ ...p, rows: [{ date: "x", description: "<script>", debit: 1, credit: 0 }] }, "Me", "Nov").includes("<script>"))
const csv = toCsv({ t: [{ a: 'x "y", z', b: "=1+1", c: -5, d: null }], empty: [] })
ok("csv quotes and defuses formulas but keeps negative numbers", csv === '# t\na,b,c,d\n"x ""y"", z",\'=1+1,-5,')
process.exit(bad ? 1 : 0)
