// Analytics — net worth trend, asset-class allocation donut, current-month
// spending by category, and a 6-month income vs expense comparison. Mirrors the
// web app's /dashboard/analytics page.

import { useMemo } from "react"
import { View, Text, StyleSheet, RefreshControl } from "react-native"
import { useRouter } from "expo-router"
import { TrendingUp } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { DonutChart } from "@/components/charts/donut-chart"
import { LineChart } from "@/components/charts/line-chart"
import { BarChart, type BarDatum } from "@/components/charts/bar-chart"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { computeClassAllocation, type AssetLike } from "@/lib/finance/portfolio"
import { EXPENSE_CATEGORIES } from "@/lib/constants"
import type { Asset, Transaction, Snapshot } from "@/lib/types"

const PALETTE = [
  "#10b981", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ef4444",
  "#14b8a6", "#6366f1", "#ec4899", "#84cc16", "#f97316",
  "#06b6d4", "#a855f7",
]

const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, c.label]))

export default function AnalyticsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, { filters, enabled: !!activeProfile })
  const { data: snapshots = [] } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "snapshot_date", ascending: true },
  })
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
    limit: 1000,
  })

  const classAlloc = useMemo(() => computeClassAllocation(assets as unknown as AssetLike[]), [assets])
  const trend = snapshots.map((s) => Number(s.net_worth) || 0)

  const spending = useMemo<BarDatum[]>(() => {
    const month = new Date().toISOString().slice(0, 7)
    const map: Record<string, number> = {}
    for (const tx of transactions) {
      if (tx.type !== "expense" || !tx.date?.startsWith(month)) continue
      map[tx.category] = (map[tx.category] || 0) + (Number(tx.amount) || 0)
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([cat, value], i) => ({
        label: CATEGORY_LABEL[cat] ?? cat,
        value,
        display: formatCompact(value),
        color: PALETTE[i % PALETTE.length],
      }))
  }, [transactions, formatCompact])

  const incomeVsExpense = useMemo(() => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth() - 5, 1)
    let income = 0
    let expense = 0
    for (const tx of transactions) {
      if (!tx.date || new Date(tx.date) < start) continue
      if (tx.type === "income") income += Number(tx.amount) || 0
      else expense += Number(tx.amount) || 0
    }
    return { income, expense, saved: income - expense }
  }, [transactions])

  const hasData = assets.length > 0 || transactions.length > 0 || snapshots.length > 0

  return (
    <Screen
      title="Analytics"
      onBack={() => router.back()}
      refreshControl={
        <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
      }
    >
      {!hasData ? (
        <EmptyState icon={TrendingUp} title="No data yet" subtitle="Add assets and transactions to unlock analytics." />
      ) : (
        <>
          {trend.length >= 2 && (
            <GlassCard>
              <Text style={[styles.title, { color: t.ink }]}>Net Worth Trend</Text>
              <Text style={[styles.subValue, { color: t.ink }]}>{formatCompact(trend[trend.length - 1])}</Text>
              <LineChart data={trend} height={150} color={t.positive} />
              <Text style={[styles.caption, { color: t.inkFaint }]}>{snapshots.length} snapshots</Text>
            </GlassCard>
          )}

          {classAlloc.length > 0 && (
            <GlassCard>
              <Text style={[styles.title, { color: t.ink }]}>Asset Allocation</Text>
              <View style={styles.allocWrap}>
                <DonutChart
                  data={classAlloc.map((s, i) => ({ value: s.value, color: PALETTE[i % PALETTE.length] }))}
                  size={150}
                  centerLabel={String(classAlloc.length)}
                  centerSub="classes"
                />
                <View style={styles.legend}>
                  {classAlloc.slice(0, 8).map((slice, i) => (
                    <View key={slice.id} style={styles.legendRow}>
                      <View style={[styles.dot, { backgroundColor: PALETTE[i % PALETTE.length] }]} />
                      <Text style={[styles.legendLabel, { color: t.ink }]} numberOfLines={1}>{slice.label}</Text>
                      <Text style={[styles.legendPct, { color: t.inkMuted }]}>{slice.pct.toFixed(0)}%</Text>
                    </View>
                  ))}
                </View>
              </View>
            </GlassCard>
          )}

          <GlassCard>
            <Text style={[styles.title, { color: t.ink }]}>Income vs Expense (6 mo)</Text>
            <BarChart
              data={[
                { label: "Income", value: incomeVsExpense.income, display: formatCompact(incomeVsExpense.income), color: t.positive },
                { label: "Expense", value: incomeVsExpense.expense, display: formatCompact(incomeVsExpense.expense), color: t.negative },
              ]}
            />
            <Text style={[styles.caption, { color: incomeVsExpense.saved >= 0 ? t.positive : t.negative }]}>
              {incomeVsExpense.saved >= 0 ? "Saved " : "Overspent "}
              {formatCompact(Math.abs(incomeVsExpense.saved))}
            </Text>
          </GlassCard>

          {spending.length > 0 && (
            <GlassCard>
              <Text style={[styles.title, { color: t.ink }]}>This Month's Spending</Text>
              <BarChart data={spending} />
            </GlassCard>
          )}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: "700", marginBottom: 10 },
  subValue: { fontSize: 24, fontWeight: "800", letterSpacing: -0.6, marginBottom: 6 },
  caption: { fontSize: 12, marginTop: 10, fontWeight: "600" },
  allocWrap: { alignItems: "center", gap: 16 },
  legend: { alignSelf: "stretch", gap: 9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 14, fontWeight: "600", flex: 1 },
  legendPct: { fontSize: 13, fontWeight: "600" },
})
