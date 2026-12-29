// Copied from the website's lib/finance/net-worth-baseline.ts: only the pure comparison helpers.
// The server-side report code in the original is not needed in the app.
import type { Snapshot } from "@/lib/types"
import { computeNetWorth, NET_WORTH_SNAPSHOT_META, type NetWorthBreakdown } from "./net-worth"

/** Comparing a live net worth against an older snapshot.
 *
 *  Snapshots taken before the formula change stored `investments − loans`
 *  (no cash & bank, no card dues). Snapshots taken since record the extra
 *  terms under `NET_WORTH_SNAPSHOT_META` keys in `asset_breakdown`. Diffing a
 *  new-formula number against an old-formula baseline shows a bogus jump equal
 *  to the user's whole cash balance, so every "change since" surface must pick
 *  the like-for-like value through these helpers. */

export type BaselineSnapshot = Pick<Snapshot, "net_worth" | "asset_breakdown">

/** True when the snapshot was written with the current formula. Presence of
 *  the meta key is what matters — a profile with no bank accounts legitimately
 *  stores `_cash_and_bank: 0`. */
export function snapshotUsesCurrentFormula(s: BaselineSnapshot): boolean {
  const breakdown = s.asset_breakdown
  if (!breakdown || typeof breakdown !== "object") return false
  return NET_WORTH_SNAPSHOT_META.cashAndBank in breakdown
}

/** The live net worth expressed in the same formula as `baseline`. */
export function netWorthComparableTo(
  wealth: NetWorthBreakdown,
  baseline: BaselineSnapshot | null | undefined,
): number {
  if (!baseline || snapshotUsesCurrentFormula(baseline)) return wealth.netWorth
  return wealth.investments - wealth.loans
}

/** A snapshot row's net worth expressed in the same formula as `baseline`
 *  (row-vs-row, e.g. the snapshots list). */
export function snapshotNetWorthComparableTo(
  s: BaselineSnapshot,
  baseline: BaselineSnapshot | null | undefined,
): number {
  const netWorth = Number(s.net_worth)
  if (!baseline || snapshotUsesCurrentFormula(baseline)) return netWorth
  if (!snapshotUsesCurrentFormula(s)) return netWorth
  // Strip the terms the old formula never had.
  const cashAndBank = Number(s.asset_breakdown[NET_WORTH_SNAPSHOT_META.cashAndBank] ?? 0)
  const cardDues = Number(s.asset_breakdown[NET_WORTH_SNAPSHOT_META.cardDues] ?? 0)
  return netWorth - cashAndBank + cardDues
}
