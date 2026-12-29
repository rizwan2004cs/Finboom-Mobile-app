// Rules for tagging a transaction to an account: overdraft, card limit, opening date, income to a card.
import { accountTagError, resolveRememberedAccount, selectableAccounts } from "./transaction-account.ts"
let failed = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? "pass " : "FAIL ") + name); if (!cond) failed++ }
const cash: any = { id: "cash", name: "Cash", type: "cash", opening_balance: 500, opening_date: "2026-01-01", credit_limit: null }
const card: any = { id: "card", name: "Slice", type: "credit_card", opening_balance: -1000, opening_date: "2026-01-01", credit_limit: 5000 }
const nolimit: any = { id: "nl", name: "Old card", type: "credit_card", opening_balance: 0, opening_date: "2026-01-01", credit_limit: null }
const tx = [{ account_id: "cash", type: "expense", amount: 200, date: "2026-02-01" }] as any
ok("income can't go to a card", selectableAccounts([cash, card], "income").length === 1 && selectableAccounts([cash, card], "expense").length === 2)
ok("remembered card is dropped for income", resolveRememberedAccount("card", [cash, card], "income") === "")
ok("remembered card kept for expense", resolveRememberedAccount("card", [cash, card], "expense") === "card")
ok("deleted remembered account is dropped", resolveRememberedAccount("gone", [cash, card], "expense") === "")
ok("untagged is always fine", accountTagError(undefined, { type: "expense", amount: 1e9, date: "2026-03-01" }, tx) === null)
ok("date before opening date is rejected", /tracks its balance from 2026-01-01/.test(accountTagError(cash, { type: "expense", amount: 10, date: "2025-12-31" }, tx) ?? ""))
ok("expense within balance (500-200=300) is fine", accountTagError(cash, { type: "expense", amount: 300, date: "2026-03-01" }, tx) === null)
ok("expense that overdraws cash is rejected", /overdraw/.test(accountTagError(cash, { type: "expense", amount: 301, date: "2026-03-01" }, tx) ?? ""))
ok("card within available credit is fine", accountTagError(card, { type: "expense", amount: 4000, date: "2026-03-01" }, []) === null)
ok("card past its limit is rejected", /exceed/.test(accountTagError(card, { type: "expense", amount: 4001, date: "2026-03-01" }, []) ?? ""))
ok("card with no limit is unlimited", accountTagError(nolimit, { type: "expense", amount: 1e7, date: "2026-03-01" }, []) === null)
ok("income is never blocked by balance", accountTagError(cash, { type: "income", amount: 1e7, date: "2026-03-01" }, tx) === null)
process.exit(failed ? 1 : 0)
