// The assistant: what the model is told about your data, what it may propose, and the failure breaker.
import { buildAssistantContext, runAssistantQuery } from "./context.ts"
import { validateAction } from "./actions.ts"
import { appRouteFor } from "./app-routes.ts"
import { createFailureBreaker } from "./breaker.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }

const P = "p1"
const tx = (o: any) => ({ id: "t", profile_id: P, user_id: "u", type: "expense", category: "food", amount: 100, currency: "INR", date: "2026-12-10", ...o })
const bank: any = { id: "bank", profile_id: P, name: "SBI", type: "bank", opening_balance: 10000, opening_date: "2026-01-01" }
const card: any = { id: "card", profile_id: P, name: "Slice", type: "credit_card", opening_balance: -3000, opening_date: "2026-01-01", credit_limit: 20000, bill_due_day: 22 }
const data: any = {
  accounts: [bank, card, { ...bank, id: "other", profile_id: "p2", name: "Other profile" }],
  parties: [{ id: "ram", name: "Ram" }],
  assets: [{ id: "a1", profile_id: P, name: "Nifty", asset_class: "stocks", current_value: 5000, invested_value: 4000 }, { id: "a2", profile_id: "p2", name: "X", asset_class: "gold", current_value: 999 }],
  budgets: [{ profile_id: P, month: "2026-12", category: "food", amount: 3000 }, { profile_id: P, month: "2026-11", category: "food", amount: 1 }],
  transactions: [
    tx({ id: "t1", amount: 500, category: "food", account_id: "bank", date: "2026-12-05" }),
    tx({ id: "t2", amount: 1500, category: "shopping", account_id: "card", date: "2026-12-06" }),
    tx({ id: "t3", type: "income", amount: 40000, category: "salary", account_id: "bank", date: "2026-12-01" }),
    tx({ id: "t4", amount: 700, category: "transfer", transfer_group_id: "g", account_id: "bank", date: "2026-12-07" }),
    tx({ id: "t5", amount: 200, category: "food", date: "2026-11-20" }),
    tx({ id: "t6", amount: 80, category: "other", date: "2026-12-08", profile_id: "p2" }),
  ],
  partyTransactions: [{ id: "pt1", party_id: "ram", type: "lent", amount: 1000, date: "2026-12-02", linked_transaction_id: "t1" }],
  sips: [], sipPayments: [],
}
const c = buildAssistantContext(data, { profileId: P, today: "2026-12-30", defaultAccountId: "bank" })
ok("only this profile's accounts are shared", c.accounts.length === 2 && !c.accounts.some((a) => a.id === "other"))
ok("this month's cashflow excludes transfers and other profiles", c.stats.expenseTotal === 2000 && c.stats.incomeTotal === 40000)
ok("expense by category", c.stats.expenseByCategory.food === 500 && c.stats.expenseByCategory.shopping === 1500 && !("transfer" in c.stats.expenseByCategory))
ok("card shows what is owed and what is available", (c.accounts.find((a) => a.id === "card") as any).outstanding === 4500 && (c.accounts.find((a) => a.id === "card") as any).available === 15500)
ok("cash & bank excludes cards", c.stats.totalAccountBalance === 10000 - 500 + 40000 - 700 && c.stats.cardDues === 4500)
ok("only this profile's assets and this month's budgets", c.assets.length === 1 && c.stats.totalAssetValue === 5000 && c.budgets.length === 1 && c.budgets[0].amount === 3000)
ok("party balance is what they owe", c.parties[0].balance === 1000)
ok("links are marked so the model won't edit them", c.recentTransactions.find((t) => t.id === "t4")?.linked === "transfer" && c.recentTransactions.find((t) => t.id === "t1")?.linked === "party")
ok("recent transactions are newest first", c.recentTransactions[0].date >= c.recentTransactions[1].date)
ok("default account passed through", c.defaultAccountId === "bank")

const q: any = runAssistantQuery(data, { kind: "query", scope: "transactions", date_from: "2026-12-01", date_to: "2026-12-30", category: "food" } as any, { profileId: P, today: "2026-12-30" })
ok("query counts only matching real transactions", q.count === 1 && q.expense === 500 && q.income === 0)
const all: any = runAssistantQuery(data, { kind: "query", scope: "transactions", date_from: "2026-12-01", date_to: "2026-12-30" } as any, { profileId: P, today: "2026-12-30" })
ok("query leaves transfers out and says so", all.expense === 2000 && all.movementsExcluded === 1)
const led: any = runAssistantQuery(data, { kind: "query", scope: "party_ledger", party_id: "ram" } as any, { profileId: P, today: "2026-12-30" })
ok("party ledger net", led.netOwedToUser === 1000 && led.entries.length === 1)

const ok1 = { kind: "add_transaction", type: "expense", amount: 200, category: "food", date: "2026-12-30", summary: "₹200 · Food" }
ok("valid add_transaction passes", validateAction(ok1) !== null)
ok("missing summary is dropped", validateAction({ ...ok1, summary: "" }) === null)
ok("negative or absurd amounts are dropped", validateAction({ ...ok1, amount: -5 }) === null && validateAction({ ...ok1, amount: 1e15 }) === null)
ok("a transfer category can't be written as a plain expense", validateAction({ ...ok1, category: "transfer" }) === null && validateAction({ ...ok1, category: "credit_card_bill" }) === null)
ok("income category must match income", validateAction({ ...ok1, type: "income", category: "food" }) === null)
ok("bad date is dropped", validateAction({ ...ok1, date: "30/12/2026" }) === null)
ok("unknown action kinds are dropped", validateAction({ kind: "drop_database", summary: "x" }) === null)
ok("navigate only to catalogued pages", validateAction({ kind: "navigate", path: "/dashboard/goals", summary: "Opening Goals" }) !== null && validateAction({ kind: "navigate", path: "https://evil.example", summary: "x" }) === null)
ok("set_budget needs an expense category and a month", validateAction({ kind: "set_budget", category: "food", amount: 3000, month: "2026-12", summary: "x" }) !== null && validateAction({ kind: "set_budget", category: "salary", amount: 3000, month: "2026-12", summary: "x" }) === null)

ok("web pages map to app screens", appRouteFor("/dashboard/accounts") === "/accounts" && appRouteFor("/dashboard") === "/" && appRouteFor("/dashboard/calculators") === "/tools" && appRouteFor("/dashboard/blog") === "/blog")
ok("Feature Board opens, unknown pages map to null", appRouteFor("/dashboard/features") === "/features" && appRouteFor("/nope") === null)

const br = createFailureBreaker({ maxFailures: 3, windowMs: 1000 })
ok("breaker trips on the third failure", !br.recordFailure("a", 0) && !br.recordFailure("a", 10) && br.recordFailure("a", 20))
ok("breaker forgets old failures and resets on success", !br.recordFailure("b", 0) && !br.recordFailure("b", 5000) && (br.recordSuccess("a"), !br.recordFailure("a", 30)))
process.exit(bad ? 1 : 0)
