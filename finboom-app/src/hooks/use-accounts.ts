import { useEffect } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useQueryClient } from "@tanstack/react-query"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { supabaseCount } from "@/lib/offline/server-count"
import { insertRow } from "@/lib/offline"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import type { Account } from "@/lib/types"

// One seed attempt per profile per session: two screens mounting at once must not both add "Cash".
const seeded = new Set<string>()

/** Accounts of the active profile. A profile that never had one gets a "Cash" account, as on the website. */
export function useAccounts() {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const qc = useQueryClient()
  const query = useOfflineQuery<Account>("accounts", user?.id, {
    filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined,
    order: { column: "created_at", ascending: true },
    enabled: !!activeProfile,
  })
  const { data: accounts = [], isFetched } = query
  const userId = user?.id
  const profileId = activeProfile?.id
  const count = accounts.length

  useEffect(() => {
    if (!userId || !profileId || !isFetched || seeded.has(profileId)) return
    seeded.add(profileId)
    const key = `finboom_accounts_seeded_${profileId}`
    ;(async () => {
      // Having (or once having) accounts means never seeding, so deleting the last one doesn't bring "Cash" back.
      if (count > 0) return AsyncStorage.setItem(key, "1")
      if (await AsyncStorage.getItem(key)) return
      // Only the server can say there are none: an empty offline copy proves nothing.
      if ((await supabaseCount("accounts", userId, profileId)) !== 0) return seeded.delete(profileId)
      await AsyncStorage.setItem(key, "1")
      const res = await insertRow<Account>("accounts", {
        user_id: userId,
        profile_id: profileId,
        name: "Cash",
        type: "cash",
        opening_balance: 0,
        opening_date: todayLocalISO(),
        updated_at: new Date().toISOString(),
      })
      if (!res.error) qc.invalidateQueries({ queryKey: ["accounts"] })
    })().catch(() => {})
  }, [userId, profileId, isFetched, count, qc])

  return { ...query, accounts }
}
