// Registers this device for push once per signed-in session and syncs the Expo
// token to the backend (device_tokens). React Native counterpart of the web
// usePushSubscription hook. Best-effort: any failure leaves the cached token in
// place and is retried on the next launch.

import { useEffect, useRef } from "react"
import { Platform } from "react-native"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { registerForPushToken } from "@/lib/push/register"

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""
const STORAGE_KEY = "finboom-push-token"

/** Stop sending this account's reminders to this phone. Call before signing out, while the session still works. */
export async function unregisterPush(getToken: () => Promise<string | null>) {
  try {
    const token = await AsyncStorage.getItem(STORAGE_KEY)
    if (!token || !API_BASE) return
    const stop = new AbortController()
    const timer = setTimeout(() => stop.abort(), 4000)
    await fetch(`${API_BASE}/api/push/device`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getToken()}` },
      body: JSON.stringify({ token }),
      signal: stop.signal,
    }).finally(() => clearTimeout(timer))
    await AsyncStorage.removeItem(STORAGE_KEY)
  } catch {
    // Offline: signing out must still work.
  }
}

export function usePushRegistration() {
  const { isSignedIn, userId, getToken } = useClerkAuth()
  const ran = useRef<string | null>(null)

  useEffect(() => {
    if (!isSignedIn || !userId || ran.current === userId) return
    ran.current = userId

    void (async () => {
      const token = await registerForPushToken()
      if (!token) return
      await AsyncStorage.setItem(STORAGE_KEY, token)

      if (!API_BASE) return
      try {
        const jwt = await getToken()
        await fetch(`${API_BASE}/api/push/device`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}),
          },
          body: JSON.stringify({ token, platform: Platform.OS }),
        })
      } catch {
        // Backend route may not exist yet; token is cached for a later retry.
      }
    })()
  }, [isSignedIn, userId, getToken])
}
