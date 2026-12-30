// Budget maths: which spending counts, month stepping, and the three-month suggestion.
import { shiftMonth, spendByCategory, suggestBudgets } from "./budgets.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }
const tx = (date: string, amount: number, category = "food", type = "expense"): any => ({ date, amount, category, type })

ok("month steps back over a year", shiftMonth("2026-01", -1) === "2025-12")
ok("month steps forward over a year", shiftMonth("2026-12", 1) === "2027-01")
const s = spendByCategory([tx("2026-12-01", 100), tx("2026-12-31", 50), tx("2026-11-30", 9), tx("2026-12-05", 999, "transfer"), tx("2026-12-05", 700, "salary", "income")], "2026-12")
ok("only this month's spending counts", s.food === 150)
ok("transfers and income are not spending", s.transfer === undefined && s.salary === undefined)
const g = suggestBudgets([tx("2026-11-02", 1000), tx("2026-10-02", 1200), tx("2026-12-02", 90000), tx("2026-08-02", 90000)], "2026-12")
ok("averages months with data, rounds up to 500, ignores this month and older ones", g.length === 1 && g[0].amount === 1500)
ok("nothing to suggest without history", suggestBudgets([], "2026-12").length === 0)
process.exit(bad ? 1 : 0)
