// App-lock gate. When a PIN is set, the app locks on cold start and whenever it
// returns from the background, requiring the PIN (or Face ID / fingerprint) to
// continue. Mirrors the web PinLockGate, adding biometric unlock and
// foreground-relock which only make sense on a native app.

import { useCallback, useEffect, useRef, useState } from "react"
import { View, Text, StyleSheet, AppState, type AppStateStatus } from "react-native"
import { LinearGradient } from "expo-linear-gradient"
import { Lock } from "lucide-react-native"
import { useTheme } from "@/theme"
import { PinPad } from "@/components/security/pin-pad"
import {
  hasPin,
  verifyPin,
  isBiometricEnabled,
  isBiometricAvailable,
  authenticateBiometric,
  getLockoutUntil,
  startLockout,
  clearLockout,
  onPinConfigChange,
  MAX_ATTEMPTS,
} from "@/lib/security/pin"

// Re-lock when the app has been in the background for longer than this.
const RELOCK_AFTER_MS = 15_000

export function PinLockGate({ children }: { children: React.ReactNode }) {
  const t = useTheme()

  const [ready, setReady] = useState(false)
  const [locked, setLocked] = useState(false)
  const [pinSet, setPinSet] = useState(false)
  const [bioOn, setBioOn] = useState(false)
  const [value, setValue] = useState("")
  const [error, setError] = useState("")
  const [lockedUntil, setLockedUntil] = useState(0)
  const [countdown, setCountdown] = useState(0)

  const attempts = useRef(0)
  const backgroundedAt = useRef<number | null>(null)

  const tryBiometric = useCallback(async () => {
    try {
      if (!(await isBiometricEnabled()) || !(await isBiometricAvailable())) return
      if ((await getLockoutUntil()) > Date.now()) return
      if (await authenticateBiometric()) {
        setLocked(false)
        setValue("")
        setError("")
        attempts.current = 0
      }
    } catch {
      // fall back to PIN entry
    }
  }, [])

  // Initial config load.
  useEffect(() => {
    let mounted = true
    ;(async () => {
      const [pin, bio, until] = await Promise.all([
        hasPin(),
        isBiometricEnabled(),
        getLockoutUntil(),
      ])
      if (!mounted) return
      setPinSet(pin)
      setBioOn(bio)
      setLockedUntil(until)
      setLocked(pin)
      setReady(true)
      if (pin && bio) void tryBiometric()
    })()
    return () => {
      mounted = false
    }
  }, [tryBiometric])

  // Keep config in sync when changed from settings (do not force a lock here —
  // locking only happens on cold start or foreground return).
  useEffect(() => {
    return onPinConfigChange(() => {
      void (async () => {
        setPinSet(await hasPin())
        setBioOn(await isBiometricEnabled())
      })()
    })
  }, [])

  // Re-lock on foreground return after a grace period.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state: AppStateStatus) => {
      if (state === "background" || state === "inactive") {
        if (backgroundedAt.current == null) backgroundedAt.current = Date.now()
        return
      }
      if (state === "active") {
        const since = backgroundedAt.current
        backgroundedAt.current = null
        if (since && Date.now() - since > RELOCK_AFTER_MS && pinSet) {
          setLocked(true)
          setValue("")
          setError("")
          void tryBiometric()
        }
      }
    })
    return () => sub.remove()
  }, [pinSet, tryBiometric])

  // Lockout countdown.
  useEffect(() => {
    if (lockedUntil <= 0) return
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000))
      setCountdown(remaining)
      if (remaining <= 0) {
        setLockedUntil(0)
        attempts.current = 0
        void clearLockout()
      }
    }, 1000)
    return () => clearInterval(id)
  }, [lockedUntil])

  const submit = useCallback(
    async (pin: string) => {
      if (lockedUntil > Date.now()) return
      if (await verifyPin(pin)) {
        setLocked(false)
        setValue("")
        setError("")
        attempts.current = 0
        await clearLockout()
      } else {
        attempts.current += 1
        const left = MAX_ATTEMPTS - attempts.current
        setValue("")
        if (attempts.current >= MAX_ATTEMPTS) {
          const until = await startLockout()
          setLockedUntil(until)
          setError("")
        } else {
          setError(`Incorrect PIN (${left} attempt${left === 1 ? "" : "s"} left)`)
        }
      }
    },
    [lockedUntil]
  )

  const onChange = useCallback(
    (v: string) => {
      setError("")
      setValue(v)
      if (v.length === 4) void submit(v)
    },
    [submit]
  )

  if (!ready) return null
  if (!locked) return <>{children}</>

  const isLockedOut = lockedUntil > Date.now()

  return (
    <View style={styles.fill}>
      <LinearGradient
        colors={
          t.scheme === "dark"
            ? ["#0a0a0a", "#111113", "#0d0d0f"]
            : ["#e8eaf0", "#f0eef5", "#eaf4f0"]
        }
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.center}>
        <View style={[styles.logo, { backgroundColor: t.glass, borderColor: t.border }]}>
          <Lock size={34} color={t.ink} />
        </View>

        <View style={styles.heading}>
          <Text style={[styles.title, { color: t.ink }]}>Enter PIN</Text>
          <Text style={[styles.subtitle, { color: t.inkMuted }]}>
            Enter your 4-digit PIN to continue
          </Text>
        </View>

        {isLockedOut ? (
          <View style={styles.lockout}>
            <Text style={[styles.lockoutTitle, { color: t.negative }]}>Too many attempts</Text>
            <Text style={[styles.subtitle, { color: t.inkMuted }]}>Try again in {countdown}s</Text>
          </View>
        ) : (
          <>
            <PinPad
              value={value}
              onChange={onChange}
              error={!!error}
              onBiometric={bioOn ? tryBiometric : undefined}
            />
            {!!error && <Text style={[styles.error, { color: t.negative }]}>{error}</Text>}
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 200 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 32, paddingHorizontal: 24 },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { alignItems: "center", gap: 4 },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 14 },
  lockout: { alignItems: "center", gap: 4, paddingVertical: 40 },
  lockoutTitle: { fontSize: 15, fontWeight: "600" },
  error: { fontSize: 13, fontWeight: "500" },
})
