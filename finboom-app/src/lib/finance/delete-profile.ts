// Deletes everything a profile owns, then the caller deletes the profile. The server cascades too, but the
// phone's own copy would keep the leftovers, so each row is removed through the offline layer.

import { deleteRow, fetchTable, getAll, remove } from "@/lib/offline"
import { deleteTransactionWithLinks } from "@/lib/finance/delete-transaction"
import type { PartyTransaction, Sip, SipPayment, Transaction } from "@/lib/types"

const CHILD_TABLES = ["sips", "budgets", "accounts", "assets", "liabilities", "goals", "snapshots", "health_checks"]

/** Resolves to false if anything could not be deleted, so the profile itself is kept. */
export async function deleteProfileData(userId: string, profileId: string): Promise<boolean> {
  // Filter here as well: an offline read can return other profiles' rows, which must never be deleted.
  const mine = async <T extends { profile_id?: string | null }>(table: string) =>
    (await fetchTable<T>(table, userId)).filter((r) => r.profile_id === profileId)

  const partyTransactions = await fetchTable<PartyTransaction>("party_transactions", userId)
  const gone = new Set<string>()
  for (const tx of await mine<Transaction>("transactions")) {
    if (gone.has(tx.id)) continue
    const result = await deleteTransactionWithLinks(userId, tx, { partyTransactions })
    if (result.error) return false
    for (const leg of result.deleted) gone.add(leg.id)
  }
  const sipIds = new Set((await mine<Sip>("sips")).map((s) => s.id))
  for (const p of await getAll<SipPayment>("sip_payments")) if (sipIds.has(p.sip_id)) await remove("sip_payments", p.id)
  for (const table of CHILD_TABLES) {
    for (const r of await mine<{ id: string; profile_id?: string | null }>(table)) {
      if ((await deleteRow(table, r.id)).error) return false
    }
  }
  return true
}
