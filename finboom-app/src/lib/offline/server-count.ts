import { createClient } from "@/supabase/client"
import { PREVIEW } from "@/dev/preview"
import { isOnline } from "./net"

/** How many rows the server holds for this profile, or null when it can't be asked. */
export async function supabaseCount(table: string, userId: string, profileId: string): Promise<number | null> {
  if (PREVIEW || !isOnline()) return null
  const { count, error } = await createClient()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("profile_id", profileId)
  return error ? null : count
}
