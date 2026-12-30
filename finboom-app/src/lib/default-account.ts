// Which account a new entry starts with: the one starred on Cash & Bank, else the last one used on this
// profile. Same rule and key names as the website; each device keeps its own choice.

import AsyncStorage from "@react-native-async-storage/async-storage"
import { lastAccountKey, resolveRememberedAccount, type TxType } from "@/lib/accounts/transaction-account"
import type { Account } from "@/lib/types"

const primaryKey = (profileId: string) => `finboom_primary_account_${profileId}`
const read = (key: string) => AsyncStorage.getItem(key).catch(() => null)

export const getPrimaryAccount = (profileId: string) => read(primaryKey(profileId))

export const setPrimaryAccount = (profileId: string, accountId: string | null) =>
  (accountId ? AsyncStorage.setItem(primaryKey(profileId), accountId) : AsyncStorage.removeItem(primaryKey(profileId))).catch(() => {})

export async function preferredAccount(profileId: string, accounts: Pick<Account, "id" | "type">[], type: TxType): Promise<string> {
  const [primary, last] = await Promise.all([getPrimaryAccount(profileId), read(lastAccountKey(profileId))])
  return resolveRememberedAccount(primary, accounts, type) || resolveRememberedAccount(last, accounts, type)
}

/** Forget a deleted account. */
export async function forgetAccount(profileId: string, accountId: string) {
  for (const key of [primaryKey(profileId), lastAccountKey(profileId)]) {
    if ((await read(key)) === accountId) await AsyncStorage.removeItem(key).catch(() => {})
  }
}
