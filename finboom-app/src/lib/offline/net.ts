/**
 * Connectivity state for the offline layer.
 *
 * React Native swap for the web's synchronous `navigator.onLine`. NetInfo is
 * event-based/async, so we cache the latest reachability in a module-level flag
 * and expose a synchronous {@link isOnline} that the data layer and sync engine
 * can call exactly like the web did.
 */
import NetInfo from "@react-native-community/netinfo"
import { PREVIEW } from "@/dev/preview"

let online = true

export function isOnline(): boolean {
  if (PREVIEW) return false // dev preview reads only the seeded local data
  return online
}

/** Best-effort interpretation of a NetInfo state into a single boolean. */
function fromState(isConnected: boolean | null, isInternetReachable: boolean | null): boolean {
  if (isConnected === false) return false
  // `isInternetReachable` is null while unknown — treat unknown as online so we
  // still attempt requests (the data layer falls back to cache on failure).
  return isInternetReachable !== false
}

// Subscribe once at module load so `isOnline()` is always current.
NetInfo.addEventListener((state) => {
  online = fromState(state.isConnected, state.isInternetReachable)
})

NetInfo.fetch()
  .then((state) => {
    online = fromState(state.isConnected, state.isInternetReachable)
  })
  .catch(() => {})
