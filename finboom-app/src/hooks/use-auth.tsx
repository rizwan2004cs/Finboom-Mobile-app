import { useEffect, useState } from "react"
import { unregisterPush } from "@/hooks/use-push"
import AsyncStorage from "@react-native-async-storage/async-storage"
import NetInfo from "@react-native-community/netinfo"
import { useUser as useClerkUser, useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { isOnline } from "@/lib/offline/net"
import { MOCK_API, PREVIEW, PREVIEW_USER } from "@/dev/preview"

const CACHED_USER_KEY = "finboom-cached-user"
// If Clerk hasn't loaded after this long (flaky network, cold start), fall back
// to the cached identity instead of showing the user a logged-out state.
const CLERK_LOAD_GRACE_MS = 4000

type AuthUser = {
  id: string
  email: string | undefined
  firstName: string | undefined
  fullName: string | undefined
  imageUrl: string | undefined
  /** "admin" or "editor" can manage the blog. Only decides what is shown: the server checks it again. */
  role?: string
}

async function getCachedUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHED_USER_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

async function clearCachedUser() {
  try {
    await AsyncStorage.removeItem(CACHED_USER_KEY)
  } catch {
    // storage unavailable - nothing to clear
  }
}

// Returns the cached user while Clerk is unable to load (offline or slow
// network). Clears itself as soon as Clerk loads so a real signed-out state is
// never masked by a stale cache.
function useCachedFallback(isClerkLoaded: boolean): AuthUser | null {
  const [fallback, setFallback] = useState<AuthUser | null>(null)

  useEffect(() => {
    if (isClerkLoaded) {
      setFallback(null)
      return
    }

    let active = true
    const applyCache = async () => {
      const cached = await getCachedUser()
      if (active) setFallback(cached)
    }

    if (!isOnline()) applyCache()

    const timer = setTimeout(applyCache, CLERK_LOAD_GRACE_MS)
    const unsub = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) applyCache()
    })

    return () => {
      active = false
      clearTimeout(timer)
      unsub()
    }
  }, [isClerkLoaded])

  return fallback
}

export function useUser() {
  if (PREVIEW) return { user: PREVIEW_USER as AuthUser, isLoaded: true, isSignedIn: true } // dev preview only
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { user, isLoaded, isSignedIn } = useClerkUser()
  const fallbackUser = useCachedFallback(isLoaded)

  const mapped: AuthUser | null = user
    ? {
        id: user.id,
        email: user.primaryEmailAddress?.emailAddress,
        firstName: user.firstName ?? undefined,
        fullName: user.fullName ?? undefined,
        imageUrl: user.imageUrl ?? undefined,
        role: (user.publicMetadata as { role?: string } | undefined)?.role,
      }
    : null

  // Cache user when authenticated so the app can restore session UI when Clerk
  // is unreachable (offline launch).
  useEffect(() => {
    if (mapped) {
      AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(mapped)).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapped?.id])

  const effectiveUser = mapped ?? fallbackUser
  const effectiveSignedIn = isSignedIn ?? fallbackUser !== null
  const effectiveLoaded = isLoaded || fallbackUser !== null

  return { user: effectiveUser, isLoaded: effectiveLoaded, isSignedIn: effectiveSignedIn }
}

export function useAuth() {
  if (PREVIEW) return { isSignedIn: true, isLoaded: true, signOut: async () => {} } // dev preview only
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const { isSignedIn, isLoaded, signOut, getToken } = useClerkAuth()
  const fallbackUser = useCachedFallback(isLoaded)
  const offlineSignedIn = !isLoaded && fallbackUser !== null

  return {
    isSignedIn: (isSignedIn ?? false) || offlineSignedIn,
    isLoaded: isLoaded || offlineSignedIn,
    signOut: async () => {
      await unregisterPush(getToken)
      await clearCachedUser()
      await signOut()
    },
  }
}

const mockToken = async () => "mock-token"

/** The sign-in token for the website's API. Sample mode gets a fake one, and only for the local mock server. */
export function useApiToken(): { getToken: () => Promise<string | null> } {
  const { getToken } = useClerkAuth()
  return { getToken: MOCK_API ? mockToken : getToken }
}
