// React Native Supabase client. Mirrors the web app's Supabase setup so the
// same Clerk user reads/writes the same rows.
//
// Two modes, selected by EXPO_PUBLIC_SUPABASE_CLERK_AUTH (matches the web's
// NEXT_PUBLIC_SUPABASE_CLERK_AUTH flag):
//  - "true"  -> third-party auth: every request carries the Clerk token via
//               `accessToken`, so Postgres RLS scopes rows to
//               `auth.jwt() ->> 'sub'`. Requires Clerk to be enabled as a
//               Supabase Third-Party Auth provider AND the secure-RLS migration.
//  - off (default) -> anon publishable key only. Rows are still scoped per user
//               because every query filters `.eq("user_id", userId)` (see
//               lib/offline/data.ts). This matches the web app's current state.
//
// Sending a Clerk token to a project that has NOT enabled Clerk third-party auth
// makes Supabase reject every request with a 401 ("JWT cryptographic operation
// failed"), so we must not attach it until the rollout is complete.

import "react-native-url-polyfill/auto"
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const useClerkAuth = process.env.EXPO_PUBLIC_SUPABASE_CLERK_AUTH === "true"

let tokenGetter: (() => Promise<string | null>) | null = null
let client: SupabaseClient | null = null

/** Register/replace the Clerk session token getter. Rebuilds the client so the
 *  new closure is used by subsequent requests. No-op for data access when
 *  third-party auth is disabled, but kept so the flag can flip without code
 *  changes. */
export function setSupabaseTokenGetter(fn: (() => Promise<string | null>) | null): void {
  tokenGetter = fn
  client = null
}

export function createClient(): SupabaseClient {
  if (client) return client
  client = createSupabaseClient(supabaseUrl ?? "", supabaseKey ?? "", {
    ...(useClerkAuth
      ? { accessToken: async () => (tokenGetter ? await tokenGetter() : null) }
      : {}),
  })
  return client
}
