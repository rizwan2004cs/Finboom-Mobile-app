// Rules for adding/editing accounts, adjusting balances and transferring money (incl. card bills).
import { buildAccountData, buildAdjustment, buildTransfer, isFutureISODate, isValidISODate } from "./account-actions.ts"
import { accountBalance } from "./accounts.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }
const err = (r: any) => ("error" in r ? r.error : null)
const id = (n: number) => n
const NOW = new Date("2026-12-30T10:00:00")
const bank: any = { id: "bank", name: "SBI", type: "bank", opening_balance: 10000, opening_date: "2026-01-01" }
const cash: any = { id: "cash", name: "Cash", type: "cash", opening_balance: 500, opening_date: "2026-03-01" }
const card: any = { id: "card", name: "Slice", type: "credit_card", opening_balance: -3000, opening_date: "2026-01-01", credit_limit: 50000, bill_due_day: 22 }

// dates
ok("valid date", isValidISODate("2026-02-28") && !isValidISODate("2026-02-30") && !isValidISODate("26-1-1"))
ok("future date", isFutureISODate("2999-01-01") && !isFutureISODate("2020-01-01"))

// add / edit account
const f = (o: any = {}) => ({ name: "SBI", type: "bank", openingBalance: "1000", openingDate: "2026-01-01", creditLimit: "", billDueDay: "", ...o })
ok("new bank account", (buildAccountData(f(), { toInr: id, now: NOW }) as any).data.opening_balance === 1000)
ok("name required", /name/.test(err(buildAccountData(f({ name: "  " }), { toInr: id })) ?? ""))
ok("bad opening balance", /opening balance/.test(err(buildAccountData(f({ openingBalance: "abc" }), { toInr: id })) ?? ""))
ok("future as-of date rejected", /future/.test(err(buildAccountData(f({ openingDate: "2999-01-01" }), { toInr: id })) ?? ""))
ok("blank opening balance is 0", (buildAccountData(f({ openingBalance: "" }), { toInr: id }) as any).data.opening_balance === 0)
const c1: any = buildAccountData(f({ type: "credit_card", openingBalance: "3000", creditLimit: "50000", billDueDay: "22" }), { toInr: id })
ok("card opening is stored NEGATIVE (what is owed)", c1.data.opening_balance === -3000 && c1.data.credit_limit === 50000 && c1.data.bill_due_day === 22)
ok("card bad limit rejected", /credit limit/.test(err(buildAccountData(f({ type: "credit_card", creditLimit: "-5" }), { toInr: id })) ?? ""))
ok("card due day 32 rejected", /between 1 and 31/.test(err(buildAccountData(f({ type: "credit_card", billDueDay: "32" }), { toInr: id })) ?? ""))
ok("bank ignores card-only fields", (buildAccountData(f({ creditLimit: "99", billDueDay: "5" }), { toInr: id }) as any).data.credit_limit === null)
const usd = (n: number) => n * 83.4567
const edit: any = buildAccountData(f({ openingBalance: "119.5" }), { account: { ...bank, opening_balance: 9973.7 }, initialOpening: "119.5", toInr: usd })
ok("untouched opening keeps the ORIGINAL stored value (no currency drift)", edit.data.opening_balance === 9973.7)
const edit2: any = buildAccountData(f({ openingBalance: "100" }), { account: { ...bank, opening_balance: 9973.7 }, initialOpening: "119.5", toInr: usd })
ok("changed opening is converted and rounded", edit2.data.opening_balance === 8345.67)

// adjust
const adj = (o: any = {}) => buildAdjustment({ account: bank, mode: "add", amount: "250", date: "2026-12-01", note: "", toInr: id, userId: "u", profileId: "p", now: NOW, ...o }) as any
ok("adjust add = income, adjustment category", adj().row.type === "income" && adj().row.category === "adjustment" && adj().row.amount === 250 && adj().row.account_id === "bank")
ok("adjust reduce = expense", adj({ mode: "reduce" }).row.type === "expense")
ok("adjust default note", adj().row.description === "Balance adjustment" && adj({ note: " fixed " }).row.description === "fixed")
ok("adjust zero rejected", /greater than 0/.test(err(adj({ amount: "0" })) ?? ""))
ok("adjust before opening date rejected", /balance starts on 2026-01-01/.test(err(adj({ date: "2025-12-31" })) ?? ""))
ok("adjust future date rejected", /future/.test(err(adj({ date: "2999-01-01" })) ?? ""))
// the adjustment really moves the balance
ok("adjust changes balance by exactly the amount", accountBalance(bank, [{ ...adj().row, id: "x" } as any]) === 10250 && accountBalance(bank, [{ ...adj({ mode: "reduce" }).row } as any]) === 9750)

// transfer
const tr = (o: any = {}) => buildTransfer({ accounts: [bank, cash, card], fromId: "bank", toId: "cash", amount: "1000", date: "2026-12-01", note: "", toInr: id, transactions: [], userId: "u", profileId: "p", groupId: "g1", now: NOW, ...o }) as any
const plain = tr()
ok("plain transfer = 2 legs, same amount, same group", plain.legs.length === 2 && plain.legs[0].type === "expense" && plain.legs[1].type === "income" && plain.legs[0].amount === 1000 && plain.legs[1].amount === 1000 && plain.legs.every((l: any) => l.transfer_group_id === "g1" && l.category === "transfer"))
ok("transfer moves money between the right accounts", plain.legs[0].account_id === "bank" && plain.legs[1].account_id === "cash")
ok("transfer nets to zero across accounts", accountBalance(bank, plain.legs) + accountBalance(cash, plain.legs) === 10000 + 500)
ok("same account rejected", /different/.test(err(tr({ toId: "bank" })) ?? ""))
ok("missing account rejected", /Pick both/.test(err(tr({ toId: "" })) ?? ""))
ok("unknown account rejected", /no longer exists/.test(err(tr({ toId: "ghost" })) ?? ""))
ok("date before the later opening date rejected", /from 2026-03-01/.test(err(tr({ date: "2026-02-01" })) ?? ""))
ok("transfer zero rejected", /greater than 0/.test(err(tr({ amount: "0" })) ?? ""))
ok("transfer description", plain.legs[0].description === "Transfer to Cash" && plain.legs[1].description === "Transfer from SBI")

// paying a card that has 3000 of dues from before it was tracked
const payBig = tr({ toId: "card", amount: "5000" })
ok("card bill 5000 with 3000 old dues = bill expense 3000 + transfer 2000 + income 5000", payBig.legs.length === 3 && payBig.legs[0].category === "credit_card_bill" && payBig.legs[0].amount === 3000 && payBig.legs[1].category === "transfer" && payBig.legs[1].amount === 2000 && payBig.legs[2].type === "income" && payBig.legs[2].amount === 5000 && payBig.legs[2].account_id === "card")
ok("card bill legs balance: bank down 5000, card dues down 5000", accountBalance(bank, payBig.legs) === 5000 && accountBalance(card, payBig.legs) === 2000)
const paySmall = tr({ toId: "card", amount: "2000" })
ok("card bill smaller than old dues = bill expense + income only", paySmall.legs.length === 2 && paySmall.legs[0].category === "credit_card_bill" && paySmall.legs[0].amount === 2000)
const payAfter = tr({ toId: "card", amount: "1500", transactions: [{ account_id: "card", type: "income", category: "transfer", amount: 3000, date: "2026-06-01" }] })
ok("after old dues are cleared, a bill payment is a pure transfer", payAfter.legs.length === 2 && payAfter.legs.every((l: any) => l.category === "transfer"))
ok("card bill wording", payBig.legs[1].description === "Card bill · Slice" && payBig.legs[2].description === "Bill payment from SBI")
ok("rupees round to 2 places", tr({ amount: "10.005", toInr: (n: number) => n * 1 }).legs[0].amount === 10.01 || tr({ amount: "10.005" }).legs[0].amount === 10)
process.exit(bad ? 1 : 0)
