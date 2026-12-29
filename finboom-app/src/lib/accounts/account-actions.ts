// The money rules behind adding/editing an account, adjusting a balance and transferring between
// accounts. Pure functions (no storage, no screens) with the website's exact rules and messages, so
// they can be tested on their own and both apps write identical rows.

import { ADJUSTMENT_CATEGORY, CREDIT_CARD_BILL_CATEGORY, TRANSFER_CATEGORY } from "@/lib/constants"
import { isCreditCard, untrackedCardDues } from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

type Result<T> = { error: string } | T

export function todayLocalISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false
  const [y, m, d] = value.split("-").map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function isFutureISODate(value: string, today: string = todayLocalISO()): boolean {
  return isValidISODate(value) && value > today
}

const round2 = (n: number) => Math.round(n * 100) / 100

/* ------------------------------ add / edit account ------------------------------ */

export interface AccountForm {
  name: string
  type: Account["type"]
  /** What the person typed, in the display currency. Cards: the amount OWED, entered positive. */
  openingBalance: string
  openingDate: string
  creditLimit: string
  billDueDay: string
}

export interface AccountData {
  name: string
  type: Account["type"]
  opening_balance: number
  opening_date: string
  credit_limit: number | null
  bill_due_day: number | null
  updated_at: string
}

/**
 * Validate the form and produce the row to save. `toInr` converts a display-currency amount to INR.
 * When editing and the opening balance field is untouched, the ORIGINAL stored value is kept, so
 * re-converting a rounded display string can never drift the stored balance.
 */
export function buildAccountData(
  form: AccountForm,
  opts: {
    account?: Account | null
    /** The opening balance as first shown in the form (to detect "untouched"). */
    initialOpening?: string
    toInr: (n: number) => number
    now?: Date
  },
): Result<{ data: AccountData }> {
  const { account, toInr } = opts
  const isCard = form.type === "credit_card"
  if (!form.name.trim()) return { error: "Enter a name for this account." }

  const opening = form.openingBalance.trim() === "" ? 0 : parseFloat(form.openingBalance)
  if (!Number.isFinite(opening)) return { error: "Enter a valid opening balance." }
  if (!isValidISODate(form.openingDate) || isFutureISODate(form.openingDate)) {
    return { error: "Pick a valid as-of date: it cannot be in the future." }
  }

  let creditLimit: number | null = null
  let billDueDay: number | null = null
  if (isCard) {
    if (form.creditLimit.trim() !== "") {
      const limit = parseFloat(form.creditLimit)
      if (!Number.isFinite(limit) || limit <= 0) return { error: "Enter a valid credit limit, or leave it blank." }
      creditLimit = round2(toInr(limit))
    }
    if (form.billDueDay.trim() !== "") {
      const day = parseInt(form.billDueDay, 10)
      if (!Number.isFinite(day) || day < 1 || day > 31) return { error: "Bill due day must be between 1 and 31." }
      billDueDay = day
    }
  }

  const untouched =
    !!account && form.openingBalance === opts.initialOpening && isCreditCard(account) === isCard
  const openingAbs = untouched ? Math.abs(Number(account!.opening_balance)) : round2(toInr(Math.abs(opening)))
  // A card's opening figure is what was OWED on the as-of date, so it is stored negative.
  const openingInr = isCard
    ? -openingAbs
    : untouched
      ? Number(account!.opening_balance)
      : round2(toInr(opening))

  return {
    data: {
      name: form.name.trim(),
      type: form.type,
      opening_balance: openingInr,
      opening_date: form.openingDate,
      credit_limit: creditLimit,
      bill_due_day: billDueDay,
      updated_at: (opts.now ?? new Date()).toISOString(),
    },
  }
}

/* ------------------------------- adjust a balance ------------------------------- */

export type TransactionInsert = Omit<Transaction, "id" | "created_at"> & { updated_at?: string }

/**
 * One transaction with the adjustment category: it moves the balance without counting as income or
 * spending. For a card, "add" means the balance (money in minus out) goes up, i.e. dues go DOWN.
 */
export function buildAdjustment(input: {
  account: Account
  mode: "add" | "reduce"
  /** In the display currency. */
  amount: string
  date: string
  note: string
  toInr: (n: number) => number
  userId: string
  profileId: string
  now?: Date
}): Result<{ row: TransactionInsert }> {
  const amount = parseFloat(input.amount)
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount greater than 0." }
  if (!isValidISODate(input.date) || isFutureISODate(input.date)) {
    return { error: "Pick a valid date: it cannot be in the future." }
  }
  if (input.date < input.account.opening_date) {
    return { error: `This account's balance starts on ${input.account.opening_date}: pick a date on or after it.` }
  }
  return {
    row: {
      user_id: input.userId,
      profile_id: input.profileId,
      type: input.mode === "add" ? "income" : "expense",
      category: ADJUSTMENT_CATEGORY,
      amount: round2(input.toInr(amount)),
      currency: "INR",
      description: input.note.trim() || "Balance adjustment",
      date: input.date,
      account_id: input.account.id,
      updated_at: (input.now ?? new Date()).toISOString(),
    },
  }
}

/* ----------------------------- transfer between accounts ----------------------------- */

/**
 * The transaction legs of a transfer, in the order they must be written. Neither counts as cashflow.
 * Paying a credit card: the slice that clears dues from before the card was tracked is a real expense
 * (those swipes were never logged); the rest was already expensed when swiped, so it is a transfer.
 * If any leg fails to save, the caller must delete the legs already written.
 */
export function buildTransfer(input: {
  accounts: Account[]
  fromId: string
  toId: string
  /** In the display currency. */
  amount: string
  date: string
  note: string
  toInr: (n: number) => number
  transactions: Transaction[]
  userId: string
  profileId: string
  groupId: string
  now?: Date
}): Result<{ legs: TransactionInsert[] }> {
  const amount = parseFloat(input.amount)
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount greater than 0." }
  if (!input.fromId || !input.toId) return { error: "Pick both accounts." }
  if (input.fromId === input.toId) return { error: "Pick two different accounts." }
  if (!isValidISODate(input.date) || isFutureISODate(input.date)) {
    return { error: "Pick a valid date: it cannot be in the future." }
  }
  const from = input.accounts.find((a) => a.id === input.fromId)
  const to = input.accounts.find((a) => a.id === input.toId)
  if (!from || !to) return { error: "One of these accounts no longer exists: pick again." }

  // Both legs must fall on/after their account's opening date, or one balance would ignore it.
  const floor = [from, to].map((a) => a.opening_date || "").sort().pop()!
  if (input.date < floor) return { error: `These accounts track balances from ${floor}: pick a date on or after it.` }

  const amountInr = round2(input.toInr(amount))
  const note = input.note.trim()
  const payingCard = isCreditCard(to)
  const common = {
    user_id: input.userId,
    profile_id: input.profileId,
    category: TRANSFER_CATEGORY,
    amount: amountInr,
    currency: "INR",
    date: input.date,
    transfer_group_id: input.groupId,
    updated_at: (input.now ?? new Date()).toISOString(),
  }

  const expenseInr = payingCard ? Math.min(amountInr, untrackedCardDues(to, input.transactions)) : 0
  const transferOutInr = round2(amountInr - expenseInr)
  const legs: TransactionInsert[] = []

  if (expenseInr > 0) {
    legs.push({
      ...common,
      type: "expense",
      category: CREDIT_CARD_BILL_CATEGORY,
      amount: expenseInr,
      account_id: from.id,
      description: note || `Credit card bill · ${to.name}`,
    })
  }
  if (transferOutInr > 0) {
    legs.push({
      ...common,
      type: "expense",
      amount: transferOutInr,
      account_id: from.id,
      description: note || (payingCard ? `Card bill · ${to.name}` : `Transfer to ${to.name}`),
    })
  }
  legs.push({
    ...common,
    type: "income",
    account_id: to.id,
    description: note || (payingCard ? `Bill payment from ${from.name}` : `Transfer from ${from.name}`),
  })
  return { legs }
}
