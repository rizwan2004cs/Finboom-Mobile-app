// Analytics — net worth trend, asset-class allocation donut, current-month
// spending by category, and a 6-month income vs expense comparison. Mirrors the
// web app's /dashboard/analytics page.

import { goBack } from "@/lib/go-back"
import { useMemo } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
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
import { CHART_SERIES, CHART_SERIES_DARK } from "@/lib/chart-palette"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { sumCashflow, transactionsInMonth } from "@/lib/finance/monthly-cashflow"
import { isAccountMovement } from "@/lib/finance/accounts"
import { sixMonthWindowKey } from "@/lib/finance/wealth-check"
import type { Asset, Transaction, Snapshot } from "@/lib/types"

const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, c.label]))

export default function AnalyticsScreen() {
  const t = useTheme()
  const PALETTE = t.scheme === "dark" ? CHART_SERIES_DARK : CHART_SERIES
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: assets = [], isPending: assetsPending } = useOfflineQuery<Asset>("assets", user?.id, { filters, enabled: !!activeProfile })
  const { data: snapshots = [], isPending: snapshotsPending } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "snapshot_date", ascending: true },
  })
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const classAlloc = useMemo(() => computeClassAllocation(assets as unknown as AssetLike[]), [assets])
  const trend = snapshots.map((s) => Number(s.net_worth) || 0)

  const spending = useMemo<BarDatum[]>(() => {
    const today = todayLocalISO()
    const map: Record<string, number> = {}
    // Transfers and balance adjustments are not spending.
    for (const tx of transactionsInMonth(transactions, today.slice(0, 7))) {
      if (tx.type !== "expense" || tx.date > today || isAccountMovement(tx)) continue
      map[tx.category] = (map[tx.category] || 0) + (Number(tx.amount) || 0)
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([cat, value]) => ({
        label: CATEGORY_LABEL[cat] ?? cat,
        value,
        display: formatCompact(value),
      }))
  }, [transactions, formatCompact])

  const incomeVsExpense = useMemo(() => {
    const from = sixMonthWindowKey()
    return sumCashflow(transactions.filter((tx) => (tx.date ?? "").slice(0, 7) >= from))
  }, [transactions])

  const hasData = assets.length > 0 || transactions.length > 0 || snapshots.length > 0

  return (
    <Screen
      loading={assetsPending || transactionsPending || snapshotsPending} skeleton="chart"
      title="Analytics"
      subtitle="Where your money goes"
      onBack={goBack}
      refreshControl={
        <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
      }
    >
      {!hasData ? (
        <EmptyState icon={TrendingUp} title="No data yet" subtitle="Add assets and transactions to unlock analytics." />
      ) : (
        <>
          {trend.length >= 2 && (
            <GlassCard padding={20}>
              <Text style={[styles.title, { color: t.ink }]}>Net Worth Trend</Text>
              <Text style={[styles.subValue, { color: t.ink }]}>{formatCompact(trend[trend.length - 1])}</Text>
              <LineChart data={trend} height={150} color={t.ink} />
              <Text style={[styles.caption, { color: t.inkFaint }]}>{snapshots.length} snapshots</Text>
            </GlassCard>
          )}

          {classAlloc.length > 0 && (
            <GlassCard padding={20}>
              <Text style={[styles.title, { color: t.ink }]}>Asset Allocation</Text>
              <View style={styles.allocWrap}>
                <DonutChart
                  data={classAlloc.map((s, i) => ({ value: s.value, color: PALETTE[i % PALETTE.length] }))}
                  size={124}
                  strokeWidth={26}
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

          <GlassCard padding={20}>
            <Text style={[styles.title, { color: t.ink }]}>Income vs Expense (6 mo)</Text>
            <BarChart
              data={[
                { label: "Income", value: incomeVsExpense.income, display: formatCompact(incomeVsExpense.income) },
                { label: "Expense", value: incomeVsExpense.expense, display: formatCompact(incomeVsExpense.expense), color: t.inkFaint },
              ]}
            />
            <Text style={[styles.caption, { color: incomeVsExpense.surplus >= 0 ? t.positive : t.negative }]}>
              {incomeVsExpense.surplus >= 0 ? "Saved " : "Overspent "}
              {formatCompact(Math.abs(incomeVsExpense.surplus))}
            </Text>
          </GlassCard>

          {spending.length > 0 && (
            <GlassCard padding={20}>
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
  title: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2, marginBottom: 12 },
  subValue: { fontSize: 24, fontWeight: "800", letterSpacing: -0.6, marginBottom: 6 },
  caption: { fontSize: 12, marginTop: 10, fontWeight: "600" },
  allocWrap: { flexDirection: "row", alignItems: "center", gap: 20, marginTop: 6 },
  legend: { flex: 1, gap: 10 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { fontSize: 12, flex: 1 },
  legendPct: { fontSize: 12, fontWeight: "500" },
})
