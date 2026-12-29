// Dashboard overview — net worth (with trend), asset/liability totals, and a
// macro allocation donut. Mirrors the web app's /dashboard page.

import { View, Text, StyleSheet, RefreshControl, Pressable } from "react-native"
import { useRouter } from "expo-router"
import { BarChart3 } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { Stat } from "@/components/ui/stat"
import { DonutChart } from "@/components/charts/donut-chart"
import { LineChart } from "@/components/charts/line-chart"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { computeMacroAllocation, MACRO_LABELS, type AssetLike, type MacroBucket } from "@/lib/finance/portfolio"
import { computeNetWorth } from "@/lib/finance/net-worth"
import type { Account, Asset, Liability, Snapshot, Transaction } from "@/lib/types"

const MACRO_HEX: Record<MacroBucket, string> = {
  equity: "#10b981",
  debt: "#0ea5e9",
  gold: "#f59e0b",
  real_estate: "#8b5cf6",
  cash: "#94a3b8",
  other: "#cbd5e1",
}

export default function DashboardScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: liabilities = [] } = useOfflineQuery<Liability>("liabilities", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: accounts = [] } = useOfflineQuery<Account>("accounts", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: snapshots = [] } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "snapshot_date", ascending: true },
  })

  // The website's one net worth formula: (investments + cash & bank) - (loans + card dues).
  const wealth = computeNetWorth({ assets, liabilities, accounts, transactions })
  const { totalAssets, totalLiabilities, netWorth, investments } = wealth

  const macro = computeMacroAllocation(assets as unknown as AssetLike[])
  const trend = snapshots.map((s) => Number(s.net_worth) || 0)

  return (
    <Screen
      title="Dashboard"
      right={
        <Pressable onPress={() => router.push("/analytics" as never)} hitSlop={8}>
          <BarChart3 size={20} color={t.ink} strokeWidth={1.8} />
        </Pressable>
      }
      refreshControl={
        <RefreshControl
          refreshing={status === "syncing"}
          onRefresh={triggerSync}
          tintColor={t.inkMuted}
        />
      }
    >
      <GlassCard elevated>
        <Text style={[styles.netLabel, { color: t.inkMuted }]}>Net Worth</Text>
        <Text style={[styles.netValue, { color: t.ink }]}>{formatCompact(netWorth)}</Text>
        {trend.length >= 2 && <LineChart data={trend} height={120} color={t.positive} />}
        <View style={styles.statRow}>
          <Stat label="Assets" value={formatCompact(totalAssets)} tone="positive" />
          <Stat label="Liabilities" value={formatCompact(totalLiabilities)} tone="negative" />
        </View>
        <Pressable onPress={() => router.push("/accounts" as never)} hitSlop={6}>
          <Text style={[styles.accountsLink, { color: t.inkMuted }]}>
            {formatCompact(wealth.cashAndBank)} cash &amp; bank · {formatCompact(wealth.cardDues)} card dues  ›
          </Text>
        </Pressable>
      </GlassCard>

      <GlassCard>
        <Text style={[styles.sectionTitle, { color: t.ink }]}>Allocation</Text>
        {macro.length === 0 ? (
          <Text style={[styles.empty, { color: t.inkFaint }]}>
            Add assets to see your allocation.
          </Text>
        ) : (
          <View style={styles.allocWrap}>
            <DonutChart
              data={macro.map((s) => ({ value: s.value, color: MACRO_HEX[s.bucket] }))}
              size={150}
              centerLabel={formatCompact(investments)}
              centerSub="Investments"
            />
            <View style={styles.legend}>
              {macro.map((slice) => (
                <View key={slice.bucket} style={styles.legendRow}>
                  <View style={[styles.dot, { backgroundColor: MACRO_HEX[slice.bucket] }]} />
                  <Text style={[styles.legendLabel, { color: t.ink }]} numberOfLines={1}>
                    {MACRO_LABELS[slice.bucket]}
                  </Text>
                  <Text style={[styles.legendPct, { color: t.inkMuted }]}>{slice.pct.toFixed(0)}%</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </GlassCard>
    </Screen>
  )
}

const styles = StyleSheet.create({
  netLabel: { fontSize: 13, fontWeight: "500" },
  netValue: { fontSize: 38, fontWeight: "800", letterSpacing: -1, marginTop: 2 },
  accountsLink: { fontSize: 12, fontWeight: "500", marginTop: 12 },
  statRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, gap: 16 },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginBottom: 12 },
  empty: { fontSize: 14 },
  allocWrap: { alignItems: "center", gap: 16 },
  legend: { alignSelf: "stretch", gap: 9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 14, fontWeight: "600", flex: 1 },
  legendPct: { fontSize: 13, fontWeight: "600" },
})
