// Settings, in the website's order: account, appearance, PIN lock, currency, email notifications, sign out,
// danger zone. (The website's data export is not in the app yet.)

import * as WebBrowser from "expo-web-browser"
import { DataExport } from "@/components/data-export"
import { clearSessions } from "@/lib/assistant/sessions"
import { SITE } from "@/lib/blog/posts"
import { useEffect, useState } from "react"
import { Alert, Image, StyleSheet, Switch, View } from "react-native"
import { useRouter } from "expo-router"
import { Globe, Lock, LogOut, Mail, Moon, RefreshCw, Settings, Sun, Trash2, Download, Sparkles, type LucideIcon } from "lucide-react-native"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { Screen } from "@/components/screen"
import { useToast } from "@/components/toast"
import { PinSetup } from "@/components/security/pin-setup"
import { Segmented } from "@/components/ui/field"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Select } from "@/components/ui/select"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme, useThemePreference, type ThemePreference } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { useAuth, useUser } from "@/hooks/use-auth"
import { CURRENCIES } from "@/lib/constants"

type EmailChannel = "reminders" | "weekly_summary" | "blog"
const EMAIL_CHANNELS: { key: EmailChannel; title: string; description: string }[] = [
  { key: "reminders", title: "Reminders & alerts", description: "SIP debits, due payments and goal milestones." },
  { key: "weekly_summary", title: "Weekly net-worth report", description: "A weekly summary of how your wealth changed." },
  { key: "blog", title: "New articles", description: "Occasional money guides from the FinBoom blog." },
]

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
]

export default function SettingsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { preference, setPreference } = useThemePreference()
  const { currency, setCurrency, refreshRates, lastUpdated } = useCurrency()
  const { user } = useUser()
  const toast = useToast()
  const [fetching, setFetching] = useState(false)
  const [prefs, setPrefs] = useState<Record<EmailChannel, boolean> | null>(null)
  const [saving, setSaving] = useState(false)
  const { signOut } = useAuth()
  const { getToken } = useClerkAuth()

  // Shown only once loaded: offline, there is nothing to toggle.
  const userId = user?.id
  useEffect(() => {
    let active = true
    getToken()
      .then((jwt) => (jwt && API_BASE ? fetch(`${API_BASE}/api/email/preferences`, { headers: { Authorization: `Bearer ${jwt}` } }) : null))
      .then((r) => (r?.ok ? r.json() : null))
      .then((d) => { if (active && typeof d?.reminders === "boolean") setPrefs(d) })
      .catch(() => {})
    return () => { active = false }
    // getToken changes identity every render; load once per person.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  const handleSignOut = async () => {
    await clearSessions()
    await signOut()
    router.replace("/login")
  }

  const runDelete = async () => {
    try {
      const jwt = await getToken()
      if (API_BASE) {
        const res = await fetch(`${API_BASE}/api/account/delete`, {
          method: "POST",
          headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
        })
        if (!res.ok) throw new Error("delete failed")
      }
    } catch {
      Alert.alert("Couldn't delete account", "Please check your connection and try again.")
      return
    }
    await clearSessions()
    await signOut()
    router.replace("/login")
  }

  const handleDelete = () => {
    Alert.alert(
      "Delete account",
      "This permanently deletes your account and all your data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Everything",
          style: "destructive",
          onPress: () =>
            Alert.alert("Final confirmation", "This action cannot be reversed.", [
              { text: "Cancel", style: "cancel" },
              { text: "Yes, delete", style: "destructive", onPress: runDelete },
            ]),
        },
      ]
    )
  }

  const togglePref = async (key: EmailChannel) => {
    if (!prefs || saving) return
    const before = prefs
    setPrefs({ ...prefs, [key]: !prefs[key] })
    setSaving(true)
    try {
      const jwt = await getToken()
      const res = await fetch(`${API_BASE}/api/email/preferences`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt}` },
        body: JSON.stringify({ [key]: !before[key] }),
      })
      if (!res.ok) throw new Error("save failed")
    } catch {
      setPrefs(before)
      toast.error("Couldn't save your preference. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const section = (Icon: LucideIcon, title: string) => (
    <View style={styles.section}>
      <Icon size={16} color={t.ink} strokeWidth={1.8} />
      <Text style={[styles.sectionText, { color: t.ink }]}>{title}</Text>
    </View>
  )

  return (
    <Screen title="Settings" subtitle="Manage your preferences">
      <GlassCard padding={20}>
        {section(Settings, "Account")}
        <View style={styles.account}>
          {user?.imageUrl
            ? <Image source={{ uri: user.imageUrl }} style={styles.avatar} />
            : <View style={[styles.avatar, { backgroundColor: t.ink }]}><Text style={{ color: t.canvas, fontWeight: "600" }}>{(user?.firstName ?? "U").charAt(0)}</Text></View>}
          <View style={styles.flex}>
            <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{user?.fullName || "User"}</Text>
            <Text style={[styles.hint, { color: t.inkFaint }]} numberOfLines={1}>{user?.email}</Text>
          </View>
        </View>
      </GlassCard>

      <GlassCard padding={20}>
        {section(t.scheme === "dark" ? Moon : Sun, "Appearance")}
        <Segmented options={THEME_OPTIONS} value={preference} onChange={setPreference} />
      </GlassCard>

      <GlassCard padding={20}>
        {section(Lock, "PIN Lock")}
        <Text style={[styles.hint, styles.gapBelow, { color: t.inkFaint }]}>Lock the app with a PIN. Works offline.</Text>
        <PinSetup />
      </GlassCard>

      <GlassCard padding={20}>
        {section(Globe, "Currency")}
        <Select title="Currency" value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c.code, label: `${c.symbol} ${c.code} - ${c.name}` }))} />
        <View style={styles.rates}>
          <Text style={[styles.hint, styles.flex, { color: t.inkFaint }]}>
            {lastUpdated ? `Rates updated ${new Date(lastUpdated).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "No rates fetched yet"}
          </Text>
          <Pressable
            disabled={fetching}
            onPress={async () => { setFetching(true); try { await refreshRates() } finally { setFetching(false) } }}
            style={[styles.rateBtn, { backgroundColor: t.sunken, opacity: fetching ? 0.6 : 1 }]}
            accessibilityRole="button"
          >
            <RefreshCw size={13} color={t.inkMuted} />
            <Text style={[styles.hint, { color: t.inkMuted, fontWeight: "500" }]}>{fetching ? "Fetching…" : "Fetch latest"}</Text>
          </Pressable>
        </View>
      </GlassCard>

      {prefs && (
        <GlassCard padding={20}>
          {section(Mail, "Email Notifications")}
          {EMAIL_CHANNELS.map((c) => (
            <View key={c.key} style={styles.pref}>
              <View style={styles.flex}>
                <Text style={[styles.name, { color: t.ink }]}>{c.title}</Text>
                <Text style={[styles.hint, { color: t.inkFaint }]}>{c.description}</Text>
              </View>
              <Switch
                value={prefs[c.key]}
                onValueChange={() => togglePref(c.key)}
                disabled={saving}
                trackColor={{ true: t.positive, false: t.border }}
                thumbColor="#FFFFFF"
                accessibilityLabel={c.title}
              />
            </View>
          ))}
        </GlassCard>
      )}

      <GlassCard padding={20}>
        {section(Download, "Export Data")}
        <Text style={[styles.hint, styles.gapBelow, { color: t.inkFaint }]}>Save a copy of all your financial data.</Text>
        <DataExport />
      </GlassCard>

      <Pressable onPress={() => WebBrowser.openBrowserAsync(`${SITE}/changelog`).catch(() => {})} style={[styles.signOut, { backgroundColor: t.sunken }]} accessibilityRole="link">
        <Sparkles size={16} color={t.ink} />
        <Text style={[styles.name, { color: t.ink }]}>{"What's New"}</Text>
      </Pressable>

      <Pressable onPress={handleSignOut} style={[styles.signOut, { backgroundColor: t.sunken }]} accessibilityRole="button">
        <LogOut size={16} color={t.ink} />
        <Text style={[styles.name, { color: t.ink }]}>Sign Out</Text>
      </Pressable>

      <GlassCard padding={20}>
        {section(Trash2, "Danger Zone")}
        <Text style={[styles.hint, styles.gapBelow, { color: t.inkFaint }]}>Permanently delete your account and all data. This cannot be undone.</Text>
        <GlassButton label="Delete Account" icon={<Trash2 size={16} color={t.negative} />} variant="destructive" onPress={handleDelete} />
      </GlassCard>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  sectionText: { fontSize: 16, fontWeight: "600" },
  account: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 14, fontWeight: "500" },
  hint: { fontSize: 12, lineHeight: 17 },
  gapBelow: { marginTop: -4, marginBottom: 12 },
  rates: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12 },
  rateBtn: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: RADIUS.control },
  pref: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  signOut: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, borderRadius: RADIUS.control },
})
