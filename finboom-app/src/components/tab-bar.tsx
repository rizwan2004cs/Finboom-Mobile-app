// Floating glass bottom tab bar with a 4-tab primary row + a "More" button that
// opens a slide-up sheet of secondary destinations. Mirrors the web app's
// MobileBottomNav (tabs: Home / Assets / Track / Loans + More sheet grid).

import { useState } from "react"
import { View, StyleSheet, } from "react-native"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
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
  Landmark,
  BookOpen,
  Sparkles,
  type LucideIcon, Lightbulb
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
  { href: "/accounts", label: "Cash & Bank", icon: Landmark },
  { href: "/budget", label: "Budget", icon: PiggyBank },
  { href: "/parties", label: "Parties", icon: HandCoins },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/sips", label: "SIPs", icon: Repeat },
  { href: "/snapshots", label: "Snapshots", icon: Camera },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/health", label: "Health", icon: Heart },
  { href: "/tools", label: "Calculators", icon: Calculator },
  { href: "/blog", label: "Blog", icon: BookOpen },
  { href: "/features", label: "Feature Board", icon: Lightbulb },
  { href: "/profiles", label: "Profiles", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
]
const ROWS = Array.from({ length: Math.ceil(MORE_ITEMS.length / 3) }, (_, i) => MORE_ITEMS.slice(i * 3, i * 3 + 3))

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const [sheetOpen, setSheetOpen] = useState(false)
  const assistant = useAssistant()

  const activeName = state.routes[state.index]?.name

  const moreActive = sheetOpen || !TABS.some((x) => x.name === activeName)

  const go = (name: string) => {
    Haptics.selectionAsync().catch(() => {})
    navigation.navigate(name)
  }

  const openMore = (href: string) => {
    setSheetOpen(false)
    router.navigate(href as never)
  }

  return (
    <>
      <View style={[styles.askWrap, { bottom: insets.bottom + 72 }]} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
            assistant.open()
          }}
          style={[styles.ask, { backgroundColor: t.surface, borderColor: t.border }]}
          accessibilityRole="button"
          accessibilityLabel="Ask FinBoom"
        >
          <Sparkles size={16} color={t.accent} strokeWidth={1.8} />
          <Text style={[styles.askText, { color: t.ink }]}>Ask FinBoom…</Text>
        </Pressable>
      </View>
      <View style={[styles.host, { paddingBottom: insets.bottom, backgroundColor: t.surface, borderTopColor: t.border }]}>
        <View style={styles.barRow}>
          {TABS.map((tab) => {
            const active = activeName === tab.name
            const Icon = tab.icon
            return (
              <Pressable
                key={tab.name}
                style={styles.item}
                onPress={() => go(tab.name)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
                pressScale={0.94}
              >
                <Icon size={22} color={active ? t.ink : t.inkFaint} strokeWidth={active ? 2 : 1.6} />
                <Text style={[styles.label, { color: active ? t.ink : t.inkFaint }]}>{tab.label}</Text>
              </Pressable>
            )
          })}
          <Pressable
            style={styles.item}
            onPress={() => setSheetOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="More"
            pressScale={0.94}
          >
            <MoreHorizontal size={22} color={moreActive ? t.ink : t.inkFaint} strokeWidth={moreActive ? 2 : 1.6} />
            <Text style={[styles.label, { color: moreActive ? t.ink : t.inkFaint }]}>More</Text>
          </Pressable>
        </View>
      </View>

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} title="More" background={t.sunken}>
        <View style={[styles.grid, { paddingBottom: insets.bottom + 16 }]}>
          {ROWS.map((row, i) => (
            <View key={i} style={styles.gridRow}>
              {row.map((item) => {
                const active = item.href === `/${activeName?.replace("/index", "")}`
                const Icon = item.icon
                return (
                  <Pressable
                    key={item.href}
                    style={[styles.tile, { backgroundColor: active ? t.ink : t.surface }]}
                    onPress={() => openMore(item.href)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Icon size={22} color={active ? t.canvas : t.inkMuted} strokeWidth={1.5} />
                    <Text style={[styles.tileText, { color: active ? t.canvas : t.inkMuted }]} numberOfLines={1}>{item.label}</Text>
                  </Pressable>
                )
              })}
              {/* keep a short last row aligned to the columns above */}
              {Array.from({ length: 3 - row.length }, (_, k) => <View key={k} style={styles.flex} />)}
            </View>
          ))}
        </View>
      </BottomSheet>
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
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    shadowColor: "#1E2A36",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  askText: { fontSize: 13, fontWeight: "600" },
  host: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 1 },
  barRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingTop: 8, paddingBottom: 8 },
  item: { alignItems: "center", justifyContent: "center", gap: 3, minWidth: 64, minHeight: 48 },
  label: { fontSize: 11, fontWeight: "500" },
  flex: { flex: 1, paddingHorizontal: 4 }, // same padding as a tile, so columns line up
  grid: { paddingHorizontal: 16, paddingTop: 2, gap: 8 },
  gridRow: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, alignItems: "center", gap: 8, paddingVertical: 16, paddingHorizontal: 4, borderRadius: 8 },
  tileText: { fontSize: 12, fontWeight: "500" },
})
