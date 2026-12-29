// Floating glass bottom tab bar with a 4-tab primary row + a "More" button that
// opens a slide-up sheet of secondary destinations. Mirrors the web app's
// MobileBottomNav (tabs: Home / Assets / Track / Loans + More sheet grid).

import { useState } from "react"
import { View, Text, Pressable, StyleSheet, Modal } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { BlurView } from "expo-blur"
import * as Haptics from "expo-haptics"
import type { BottomTabBarProps } from "expo-router/js-tabs"
import {
  LayoutDashboard,
  Wallet,
  ArrowUpDown,
  CreditCard,
  MoreHorizontal,
  PiggyBank,
  HandCoins,
  Target,
  Repeat,
  Camera,
  Heart,
  Calculator,
  Users,
  Settings,
  BarChart3,
  X,
  Landmark,
  Sparkles,
  type LucideIcon,
} from "lucide-react-native"
import { useTheme } from "@/theme"
import { useAssistant } from "@/providers/assistant-context"

const TABS: { name: string; label: string; icon: LucideIcon }[] = [
  { name: "index", label: "Home", icon: LayoutDashboard },
  { name: "assets", label: "Assets", icon: Wallet },
  { name: "transactions", label: "Track", icon: ArrowUpDown },
  { name: "liabilities", label: "Loans", icon: CreditCard },
]

const MORE_ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/accounts", label: "Cash & Bank", icon: Landmark },
  { href: "/budget", label: "Budget", icon: PiggyBank },
  { href: "/parties", label: "Parties", icon: HandCoins },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/sips", label: "SIPs", icon: Repeat },
  { href: "/snapshots", label: "Snapshots", icon: Camera },
  { href: "/health", label: "Health", icon: Heart },
  { href: "/tools", label: "Calculators", icon: Calculator },
  { href: "/profiles", label: "Profiles", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
]

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [sheetOpen, setSheetOpen] = useState(false)
  const assistant = useAssistant()

  const activeName = state.routes[state.index]?.name

  const go = (name: string) => {
    Haptics.selectionAsync().catch(() => {})
    navigation.navigate(name)
  }

  const openMore = (href: string) => {
    setSheetOpen(false)
    router.push(href as never)
  }

  return (
    <>
      <View style={[styles.askWrap, { bottom: insets.bottom + 84 }]} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
            assistant.open()
          }}
          style={[styles.ask, { backgroundColor: t.glassElevated, borderColor: t.border }]}
          accessibilityRole="button"
          accessibilityLabel="Ask FinBoom"
        >
          <BlurView intensity={50} tint={t.blurTint} style={StyleSheet.absoluteFill} />
          <Sparkles size={16} color={t.ink} strokeWidth={1.8} />
          <Text style={[styles.askText, { color: t.ink }]}>Ask FinBoom…</Text>
        </Pressable>
      </View>
      <View style={[styles.host, { paddingBottom: insets.bottom + 10 }]} pointerEvents="box-none">
        <View style={[styles.bar, { borderColor: t.border }]}>
          <BlurView intensity={60} tint={t.blurTint} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.glassElevated }]} />
          <View style={styles.barRow}>
            {TABS.map((tab) => {
              const active = activeName === tab.name
              const Icon = tab.icon
              return (
                <Pressable key={tab.name} style={styles.item} onPress={() => go(tab.name)}>
                  <Icon
                    size={22}
                    color={active ? t.ink : t.inkFaint}
                    strokeWidth={active ? 2.2 : 1.6}
                  />
                  <Text style={[styles.label, { color: active ? t.ink : t.inkFaint }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              )
            })}
            <Pressable style={styles.item} onPress={() => setSheetOpen(true)}>
              <MoreHorizontal size={22} color={t.inkFaint} strokeWidth={1.6} />
              <Text style={[styles.label, { color: t.inkFaint }]}>More</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setSheetOpen(false)} />
        <View style={[styles.sheet, { backgroundColor: t.canvas, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.sheetHandle}>
            <View style={[styles.handle, { backgroundColor: t.inkFaint }]} />
          </View>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: t.ink }]}>More</Text>
            <Pressable onPress={() => setSheetOpen(false)} style={[styles.closeBtn, { backgroundColor: t.glass }]}>
              <X size={16} color={t.ink} strokeWidth={2.5} />
            </Pressable>
          </View>
          <View style={styles.grid}>
            {MORE_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <Pressable
                  key={item.href}
                  style={[styles.gridItem, { backgroundColor: t.glass, borderColor: t.border }]}
                  onPress={() => openMore(item.href)}
                >
                  <Icon size={22} color={t.ink} strokeWidth={1.6} />
                  <Text style={[styles.gridLabel, { color: t.ink }]}>{item.label}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  askWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  ask: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  askText: { fontSize: 13, fontWeight: "600" },
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  bar: {
    width: "100%",
    maxWidth: 460,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 10,
  },
  item: { alignItems: "center", gap: 3, minWidth: 56 },
  label: { fontSize: 10, fontWeight: "600" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
  },
  sheetHandle: { alignItems: "center", paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, opacity: 0.5 },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  sheetTitle: { fontSize: 16, fontWeight: "700" },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingTop: 4,
  },
  gridItem: {
    width: "31%",
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gridLabel: { fontSize: 11, fontWeight: "600" },
})
