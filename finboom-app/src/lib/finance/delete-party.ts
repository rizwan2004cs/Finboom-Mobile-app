// Deleting party entries together with the income/expense transaction each one created, as on the website.
// The linked transaction goes first: if that fails nothing else is touched, so the two never drift apart.

import { deleteRow, fetchTable } from "@/lib/offline"
import { deleteTransactionWithLinks } from "@/lib/finance/delete-transaction"
import type { PartyTransaction, Transaction } from "@/lib/types"

/** Resolves to false when something could not be deleted. */
export async function deletePartyEntries(userId: string, entries: PartyTransaction[], all: PartyTransaction[]): Promise<boolean> {
  const transactions = entries.some((e) => e.linked_transaction_id) ? await fetchTable<Transaction>("transactions", userId) : []
  const gone = new Set<string>()
  for (const e of entries) {
    if (gone.has(e.id)) continue
    const linked = transactions.find((x) => x.id === e.linked_transaction_id)
    if (linked) {
      const result = await deleteTransactionWithLinks(userId, linked, { partyTransactions: all })
      if (result.error) return false
      for (const p of result.deletedPartyTransactions) gone.add(p.id)
    }
    if (!gone.has(e.id)) {
      const { error } = await deleteRow("party_transactions", e.id)
      if (error) return false
      gone.add(e.id)
    }
  }
  return true
}
