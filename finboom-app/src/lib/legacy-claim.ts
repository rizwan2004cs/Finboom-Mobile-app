// Re-attach a person's old data after the Clerk dev -> production move. Production gives everyone
// a new user id while the database still keys their rows to the old one; the web backend matches
// them by VERIFIED email and re-keys the rows (see the web repo's /api/account/claim-legacy).
// This is the same step the website runs on first sign-in.

export type ClaimResult = { claimed: boolean; reason?: string }

/** Reasons after which the app should stop asking (the answer will not change). */
const FINAL_REASONS = new Set(["nothing_to_claim", "new_account_has_data", "same_id"])

export function isFinalClaimResult(r: ClaimResult): boolean {
  return r.claimed === true || (r.reason !== undefined && FINAL_REASONS.has(r.reason))
}

/** AsyncStorage key remembering that this person's claim is settled. */
export const claimFlagKey = (userId: string) => `finboom_legacy_claim_v1_${userId}`

/**
 * Ask the web backend to claim this person's old data. Returns null when the request could not be
 * completed (offline, server error): the caller should try again on the next launch.
 */
export async function requestLegacyClaim(
  apiBase: string,
  getToken: () => Promise<string | null>,
  signal?: AbortSignal,
): Promise<ClaimResult | null> {
  if (!apiBase) return null
  const token = await getToken()
  if (!token) return null
  const res = await fetch(`${apiBase.replace(/\/$/, "")}/api/account/claim-legacy`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
  if (!res.ok) return null
  return (await res.json()) as ClaimResult
}
