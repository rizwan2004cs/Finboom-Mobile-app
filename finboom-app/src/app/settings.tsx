// Settings — appearance (theme), display currency, security (PIN + biometric
// lock), and account (sign out, delete account).

import { View, StyleSheet, Alert } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { LogOut, Trash2 } from "lucide-react-native"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { GlassButton } from "@/components/ui/glass-button"
import { PinSetup } from "@/components/security/pin-setup"
import { useTheme, useThemePreference, type ThemePreference } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { useAuth } from "@/hooks/use-auth"
import { CURRENCIES } from "@/lib/constants"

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
  const { currency, setCurrency } = useCurrency()
  const { signOut } = useAuth()
  const { getToken } = useClerkAuth()

  const handleSignOut = async () => {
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

  return (
    <Screen title="Settings" onBack={() => router.back()}>
      <GlassCard>
        <Text style={[styles.section, { color: t.ink }]}>Appearance</Text>
        <View style={styles.pillRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = preference === opt.value
            return (
              <Pressable
                key={opt.value}
                onPress={() => setPreference(opt.value)}
                style={[
                  styles.pill,
                  { borderColor: t.border, backgroundColor: active ? t.ink : "transparent" },
                ]}
              >
                <Text style={[styles.pillText, { color: active ? t.canvas : t.inkMuted }]}>
                  {opt.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={[styles.section, { color: t.ink }]}>Display Currency</Text>
        <View style={styles.pillWrap}>
          {CURRENCIES.map((c) => {
            const active = currency === c.code
            return (
              <Pressable
                key={c.code}
                onPress={() => setCurrency(c.code)}
                style={[
                  styles.pill,
                  { borderColor: t.border, backgroundColor: active ? t.ink : "transparent" },
                ]}
              >
                <Text style={[styles.pillText, { color: active ? t.canvas : t.inkMuted }]}>
                  {c.symbol} {c.code}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </GlassCard>

      <GlassCard>
        <Text style={[styles.section, { color: t.ink }]}>Security</Text>
        <PinSetup />
      </GlassCard>

      <GlassButton
        label="Sign out"
        icon={<LogOut size={18} color={t.negative} />}
        variant="destructive"
        fullWidth
        onPress={handleSignOut}
      />

      <GlassCard>
        <Text style={[styles.section, { color: t.ink }]}>Danger Zone</Text>
        <Text style={[styles.dangerHint, { color: t.inkMuted }]}>
          Permanently delete your account and all data. This cannot be undone.
        </Text>
        <GlassButton
          label="Delete account"
          icon={<Trash2 size={18} color={t.negative} />}
          variant="destructive"
          fullWidth
          onPress={handleDelete}
        />
      </GlassCard>
    </Screen>
  )
}

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  dangerHint: { fontSize: 13, marginBottom: 12, lineHeight: 18 },
  pillRow: { flexDirection: "row", gap: 8 },
  pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillText: { fontSize: 13, fontWeight: "600" },
})
