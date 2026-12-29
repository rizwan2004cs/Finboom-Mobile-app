// Rules for tagging a transaction to a cash / bank / credit-card account. Same rules as the
// website's Add Transaction modal, kept as plain functions so they can be tested without a screen.

import type { Account, Transaction } from "@/lib/types"
import { accountBalance, isCreditCard, spendGuardError } from "@/lib/finance/accounts"

export type TxType = "income" | "expense"

/** The AsyncStorage key remembering the last account used on a profile. */
export const lastAccountKey = (profileId: string) => `finboom_last_account_${profileId}`

/** Accounts that may be chosen for this direction. Money coming IN never goes to a credit card. */
export function selectableAccounts<T extends Pick<Account, "type">>(accounts: T[], type: TxType): T[] {
  return type === "income" ? accounts.filter((a) => !isCreditCard(a)) : accounts
}

/** The remembered account if it still exists and suits the direction, else "" (not tracked). */
export function resolveRememberedAccount(
  remembered: string | null | undefined,
  accounts: Pick<Account, "id" | "type">[],
  type: TxType,
): string {
  if (!remembered) return ""
  return selectableAccounts(accounts, type).some((a) => a.id === remembered) ? remembered : ""
}

/**
 * Why this transaction can't be tagged to `account`, or null when it can:
 *  - dated before the account's opening date (its balance would silently ignore it)
 *  - an expense that would overdraw cash/bank, or pass a card's credit limit.
 * `transactions` must already exclude the transaction being edited.
 */
export function accountTagError(
  account: Account | undefined,
  input: { type: TxType; amount: number; date: string },
  transactions: Pick<Transaction, "account_id" | "type" | "amount" | "date">[],
): string | null {
  if (!account) return null
  if (input.date < account.opening_date) {
    return `${account.name} tracks its balance from ${account.opening_date}: pick a later date or "Not tracked".`
  }
  if (input.type === "expense") {
    return spendGuardError(account, accountBalance(account, transactions), input.amount)
  }
  return null
}
