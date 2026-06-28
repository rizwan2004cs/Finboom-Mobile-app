// Sticky top bar: page title + active-profile avatar, currency pill, and a sync
// status dot. Mirrors the web app's TopBar (compact mobile variant).

import { View, Text, Pressable, StyleSheet } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { ChevronLeft } from "lucide-react-native"
import { BlurView } from "expo-blur"
import { useTheme } from "@/theme"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOffline } from "@/providers/offline-provider"

export function TopBar({
  title,
  onBack,
  right,
}: {
  title: string
  onBack?: () => void
  right?: React.ReactNode
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { activeProfile } = useProfile()
  const { currency } = useCurrency()
  const { online, status } = useOffline()

  const dotColor = !online
    ? t.inkFaint
    : status === "syncing"
      ? t.accent
      : status === "error"
        ? t.negative
        : t.positive

  const initial = (activeProfile?.name ?? "P").charAt(0).toUpperCase()

  return (
    <View style={{ paddingTop: insets.top }}>
      <BlurView intensity={40} tint={t.blurTint} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.glassElevated }]} />
      <View style={[styles.row, { borderBottomColor: t.border }]}>
        <View style={styles.left}>
          {onBack && (
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <ChevronLeft size={24} color={t.ink} />
            </Pressable>
          )}
          <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.right}>
          {right}
          <View style={[styles.currencyPill, { borderColor: t.border }]}>
            <View style={[styles.dot, { backgroundColor: dotColor }]} />
            <Text style={[styles.currencyText, { color: t.inkMuted }]}>{currency}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/profiles")}
            style={[styles.avatar, { backgroundColor: t.ink }]}
          >
            <Text style={[styles.avatarText, { color: t.canvas }]}>{initial}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  left: { flexDirection: "row", alignItems: "center", gap: 4, flex: 1 },
  backBtn: { marginLeft: -8 },
  title: { fontSize: 20, fontWeight: "700", letterSpacing: -0.4 },
  right: { flexDirection: "row", alignItems: "center", gap: 10 },
  currencyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  currencyText: { fontSize: 12, fontWeight: "600" },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 13, fontWeight: "700" },
})
