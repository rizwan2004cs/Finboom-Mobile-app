import { useEffect, useRef, useState, type ReactNode } from "react"
import { ActivityIndicator, StyleSheet, View } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { useUser } from "@/hooks/use-auth"
import { useTheme } from "@/theme"
import { claimFlagKey, isFinalClaimResult, requestLegacyClaim } from "@/lib/legacy-claim"

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""
// Never block the app for long: offline or a slow server falls through to the app.
const MAX_WAIT_MS = 6000

/**
 * Runs once per person, before their first profile is created. If they have data from before the
 * login move it is re-attached to their new account by verified email, so they never see an empty
 * app. Does nothing for everyone else.
 */
export function LegacyClaimGate({ children }: { children: ReactNode }) {
  const { user } = useUser()
  const { getToken } = useClerkAuth()
  const t = useTheme()
  const userId = user?.id
  const [doneFor, setDoneFor] = useState<string | null>(null)
  // getToken's identity changes every render; a ref keeps the effect below from restarting each time.
  const getTokenRef = useRef(getToken)
  getTokenRef.current = getToken

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    let cancelled = false
    const finish = () => {
      if (!cancelled) setDoneFor(userId)
    }
    const timer = setTimeout(finish, MAX_WAIT_MS)

    ;(async () => {
      try {
        if (await AsyncStorage.getItem(claimFlagKey(userId))) return
        const result = await requestLegacyClaim(API_BASE, () => getTokenRef.current(), controller.signal)
        if (result && isFinalClaimResult(result)) {
          await AsyncStorage.setItem(claimFlagKey(userId), "1")
        }
      } catch {
        // Offline or server error: try again on the next launch.
      } finally {
        clearTimeout(timer)
        finish()
      }
    })()

    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [userId])

  if (userId && doneFor !== userId) {
    return (
      // Same blank canvas and single spinner as the launch splash, so startup reads as one loading
      // state instead of two different ones in a row.
      <View style={[styles.wrap, { backgroundColor: t.canvas }]}>
        <ActivityIndicator color={t.ink} />
      </View>
    )
  }
  return <>{children}</>
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center" },
})
