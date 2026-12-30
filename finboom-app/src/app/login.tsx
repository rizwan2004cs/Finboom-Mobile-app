// Native auth screen (Clerk Expo). Supports email/password sign-in & sign-up
// with email-code verification, plus Google SSO. Replaces the web app's hosted
// <SignIn/> component, which has no React Native equivalent.

import { useState, useEffect, useCallback } from "react"
import { View, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSignIn, useSignUp, useSSO } from "@clerk/clerk-expo"
import * as WebBrowser from "expo-web-browser"
import * as AuthSession from "expo-auth-session"
import { BrandLoader } from "@/components/brand-loader"
import { GlassCard } from "@/components/ui/glass-card"
import { GlassButton } from "@/components/ui/glass-button"
import { useTheme } from "@/theme"

WebBrowser.maybeCompleteAuthSession()

type Mode = "signin" | "signup"

export default function LoginScreen() {
  const t = useTheme()
  const { signIn, setActive: setSignInActive, isLoaded: signInLoaded } = useSignIn()
  const { signUp, setActive: setSignUpActive, isLoaded: signUpLoaded } = useSignUp()
  const { startSSOFlow } = useSSO()

  const [mode, setMode] = useState<Mode>("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [pendingVerification, setPendingVerification] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Covers the form from the tap on Google until the root layout opens the app (or the person cancels).
  const [withGoogle, setWithGoogle] = useState(false)

  // Warm up the browser for a snappier OAuth flow.
  useEffect(() => {
    WebBrowser.warmUpAsync()
    return () => {
      WebBrowser.coolDownAsync()
    }
  }, [])

  const friendly = (e: unknown) => {
    const msg =
      (e as { errors?: { message?: string }[] })?.errors?.[0]?.message ??
      (e as Error)?.message ??
      "Something went wrong. Please try again."
    setError(msg)
  }

  const handleEmailAuth = useCallback(async () => {
    setError(null)
    if (!email || !password) {
      setError("Enter your email and password.")
      return
    }
    setBusy(true)
    try {
      if (mode === "signin") {
        if (!signInLoaded) return
        const res = await signIn.create({ identifier: email, password })
        if (res.status === "complete") {
          await setSignInActive({ session: res.createdSessionId })
        }
      } else {
        if (!signUpLoaded) return
        await signUp.create({ emailAddress: email, password })
        await signUp.prepareEmailAddressVerification({ strategy: "email_code" })
        setPendingVerification(true)
      }
    } catch (e) {
      friendly(e)
    } finally {
      setBusy(false)
    }
  }, [mode, email, password, signIn, signUp, signInLoaded, signUpLoaded, setSignInActive])

  const handleVerify = useCallback(async () => {
    setError(null)
    if (!signUpLoaded || !code) return
    setBusy(true)
    try {
      const res = await signUp.attemptEmailAddressVerification({ code })
      if (res.status === "complete") {
        await setSignUpActive({ session: res.createdSessionId })
      }
    } catch (e) {
      friendly(e)
    } finally {
      setBusy(false)
    }
  }, [signUpLoaded, signUp, code, setSignUpActive])

  const handleGoogle = useCallback(async () => {
    setError(null)
    setBusy(true)
    setWithGoogle(true)
    let signedIn = false
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: "oauth_google",
        // A fixed, app-specific return address: it must be on the Clerk allowlist (Native applications >
        // Allowlist for mobile SSO redirect). Resolves to finboomapp://sso-callback.
        redirectUrl: AuthSession.makeRedirectUri({ path: "sso-callback" }),
      })
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId })
        signedIn = true
      }
    } catch (e) {
      friendly(e)
    } finally {
      setBusy(false)
      if (!signedIn) setWithGoogle(false)
    }
  }, [startSSOFlow])

  return (
    <View style={[styles.root, { backgroundColor: t.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.center}
      >
        <View style={styles.inner}>
          <Text style={[styles.brand, { color: t.ink }]}>FinBoom</Text>
          <Text style={[styles.subtitle, { color: t.inkMuted }]}>
            {pendingVerification
              ? "Enter the code we emailed you"
              : mode === "signin"
                ? "Sign in to track your wealth"
                : "Create your account"}
          </Text>

          <GlassCard elevated style={styles.card} contentStyle={styles.cardContent}>
            {pendingVerification ? (
              <>
                <TextInput
                  style={[styles.input, { color: t.ink, borderColor: t.border, backgroundColor: t.surface }]}
                  placeholder="Verification code"
                  placeholderTextColor={t.inkFaint}
                  keyboardType="number-pad"
                  value={code}
                  onChangeText={setCode}
                  autoFocus
                />
                <GlassButton
                  label="Verify"
                  variant="primary"
                  fullWidth
                  loading={busy}
                  onPress={handleVerify}
                />
              </>
            ) : (
              <>
                <GlassButton label="Continue with Google" fullWidth loading={busy} onPress={handleGoogle} />
                <View style={styles.divider}>
                  <View style={[styles.line, { backgroundColor: t.border }]} />
                  <Text style={[styles.dividerText, { color: t.inkFaint }]}>or</Text>
                  <View style={[styles.line, { backgroundColor: t.border }]} />
                </View>
                <TextInput
                  style={[styles.input, { color: t.ink, borderColor: t.border, backgroundColor: t.surface }]}
                  placeholder="Email"
                  placeholderTextColor={t.inkFaint}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                />
                <TextInput
                  style={[styles.input, { color: t.ink, borderColor: t.border, backgroundColor: t.surface }]}
                  placeholder="Password"
                  placeholderTextColor={t.inkFaint}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
                <GlassButton
                  label={mode === "signin" ? "Sign in" : "Sign up"}
                  variant="primary"
                  fullWidth
                  loading={busy}
                  onPress={handleEmailAuth}
                />
              </>
            )}

            {error && <Text style={[styles.error, { color: t.negative }]}>{error}</Text>}
          </GlassCard>

          {!pendingVerification && (
            <Pressable
              onPress={() => {
                setMode(mode === "signin" ? "signup" : "signin")
                setError(null)
              }}
              style={styles.toggle}
            >
              <Text style={[styles.toggleText, { color: t.inkMuted }]}>
                {mode === "signin" ? "Don't have an account? " : "Already have an account? "}
                <Text style={{ color: t.ink, fontWeight: "700" }}>
                  {mode === "signin" ? "Sign up" : "Sign in"}
                </Text>
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
      {withGoogle && <BrandLoader overlay />}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: "center" },
  inner: { paddingHorizontal: 24, gap: 8 },
  brand: { fontSize: 34, fontWeight: "700", letterSpacing: -1, textAlign: "center" },
  subtitle: { fontSize: 14, textAlign: "center", marginBottom: 16 },
  card: { width: "100%" },
  cardContent: { gap: 12, padding: 20 },
  input: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: "Geist_400Regular",
  },
  divider: { flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 2 },
  line: { flex: 1, height: 1 },
  dividerText: { fontSize: 12 },
  error: { fontSize: 13, textAlign: "center" },
  toggle: { paddingVertical: 16, alignItems: "center" },
  toggleText: { fontSize: 13 },
})
