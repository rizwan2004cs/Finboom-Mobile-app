// Net worth over time, like the website: a chart by period and by asset class, then each snapshot with its
// change, totals and asset split. The camera button captures (or refreshes) today's.

import { useState } from "react"
import { View, StyleSheet, RefreshControl, Alert } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Camera, Trash2, TrendingDown, TrendingUp } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { useToast } from "@/components/toast"
import { fetchTable, insertRow, updateRow } from "@/lib/offline"
import { useQueryClient } from "@tanstack/react-query"
import { computeNetWorth, NET_WORTH_SNAPSHOT_META } from "@/lib/finance/net-worth"
import { buildSnapshotBreakdown, isSnapshotMetaKey } from "@/lib/finance/monthly-cashflow"
import { snapshotNetWorthComparableTo } from "@/lib/finance/net-worth-baseline"
import { ASSET_CLASSES } from "@/lib/constants"
import { CHART_SERIES, CHART_SERIES_DARK } from "@/lib/chart-palette"
import { LineChart } from "@/components/charts/line-chart"
import { FilterChips } from "@/components/party-entry"
import type { Account, Asset, Liability, Sip, SipPayment, Snapshot, Transaction } from "@/lib/types"

const RANGES = [["1M", 1], ["6M", 6], ["1Y", 12], ["3Y", 36], ["5Y", 60], ["All", 0]] as const
type Range = (typeof RANGES)[number][0]
const CASH = "cash_and_bank"

/** What a snapshot's assets are made of, largest first. Cash is stored apart from the asset classes. */
function splitOf(s: Snapshot): [string, number][] {
  const b = (s.asset_breakdown ?? {}) as Record<string, number>
  const parts = Object.entries(b).filter(([k, v]) => !isSnapshotMetaKey(k) && Number(v) > 0).map(([k, v]): [string, number] => [k, Number(v)])
  const cash = Number(b[NET_WORTH_SNAPSHOT_META.cashAndBank] ?? 0)
  return [...parts.sort((x, y) => y[1] - x[1]), ...(cash > 0 ? [[CASH, cash] as [string, number]] : [])]
}
const partLabel = (id: string) => (id === CASH ? "Cash & bank" : ASSET_CLASSES.find((c) => c.id === id)?.label ?? id)
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })

export default function SnapshotsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const toast = useToast()
  const qc = useQueryClient()
  const del = useDeleteMutation("snapshots", { successMessage: "Snapshot deleted" })
  const [taking, setTaking] = useState(false)
  const [range, setRange] = useState<Range>("All")
  const [picked, setPicked] = useState("net_worth")

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: snapshots = [], isPending: snapshotsPending } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "snapshot_date", ascending: false },
  })

  const takeSnapshot = async () => {
    if (!user || !activeProfile || taking) return
    setTaking(true)
    try {
      // Read fresh, complete rows: a query still loading would look like zero and save a wrong net worth.
      const mine = <T extends { profile_id?: string | null }>(rows: T[]) => rows.filter((r) => r.profile_id === activeProfile.id)
      const [assets, liabilities, accounts, transactions, sips, sipPayments] = await Promise.all([
        fetchTable<Asset>("assets", user.id).then(mine),
        fetchTable<Liability>("liabilities", user.id).then(mine),
        fetchTable<Account>("accounts", user.id).then(mine),
        fetchTable<Transaction>("transactions", user.id).then(mine),
        fetchTable<Sip>("sips", user.id).then(mine),
        fetchTable<SipPayment>("sip_payments", user.id),
      ])
      // The same formula and extra fields as the website: both apps share this history.
      const wealth = computeNetWorth({ assets, liabilities, accounts, transactions })
      const breakdown = {
        ...buildSnapshotBreakdown(assets, transactions, sips, new Date(), sipPayments),
        [NET_WORTH_SNAPSHOT_META.cashAndBank]: wealth.cashAndBank,
        [NET_WORTH_SNAPSHOT_META.cardDues]: wealth.cardDues,
      }
      const now = new Date()
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      const payload = {
        total_assets: wealth.totalAssets,
        total_liabilities: wealth.totalLiabilities,
        net_worth: wealth.netWorth,
        asset_breakdown: breakdown,
        currency: "INR",
        snapshot_date: todayStr,
      }
      // Ask the server too: today's snapshot may have been taken on the website.
      const today = await fetchTable<Snapshot>("snapshots", user.id, {
        filters: [{ column: "profile_id", op: "eq", value: activeProfile.id }, { column: "snapshot_date", op: "eq", value: todayStr }],
      })
      const existingToday = today[0] ?? snapshots.find((s) => s.snapshot_date === todayStr)
      if (existingToday) {
        const { error } = await updateRow("snapshots", existingToday.id, payload)
        if (!error) toast.success("Today's snapshot updated")
      } else {
        const { error } = await insertRow("snapshots", { user_id: user.id, profile_id: activeProfile.id, ...payload })
        if (!error) toast.success("Snapshot captured")
      }
      qc.invalidateQueries({ queryKey: ["snapshots"] })
    } finally {
      setTaking(false)
    }
  }

  const confirmDelete = (s: Snapshot) => {
    Alert.alert("Delete snapshot", `Remove the snapshot from ${s.snapshot_date}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(s.id) },
    ])
  }

  const colors = t.scheme === "dark" ? CHART_SERIES_DARK : CHART_SERIES
  const months = RANGES.find(([id]) => id === range)![1]
  const start = new Date()
  start.setMonth(start.getMonth() - months)
  const from = months ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}` : ""
  const inRange = snapshots.filter((s) => s.snapshot_date >= from).reverse()
  const classes = [...new Set([...inRange].reverse().flatMap((s) => splitOf(s).map(([id]) => id)))]
  const series = [{ id: "net_worth", label: "Net worth" }, { id: "assets", label: "Total assets" }, ...classes.map((id) => ({ id, label: partLabel(id) }))]
  // A class can drop out when the period shrinks: fall back to net worth.
  const shown = series.find((x) => x.id === picked) ?? series[0]
  const points = inRange.map((s) =>
    shown.id === "net_worth" ? Number(s.net_worth) : shown.id === "assets" ? Number(s.total_assets) : splitOf(s).find(([id]) => id === shown.id)?.[1] ?? 0)

  return (
    <>
      <Screen
        loading={snapshotsPending} skeleton="chart"
        title="Snapshots"
        subtitle="Your net worth over time"
        right={<HeadingButton Icon={Camera} label="Take snapshot" primary onPress={takeSnapshot} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {snapshots.length === 0 ? (
          <EmptyState icon={Camera} title="No snapshots" subtitle="Capture your net worth over time to watch it grow." />
        ) : (
          <>
            {snapshots.length > 1 && (
              <GlassCard padding={16}>
                <Text style={[styles.name, { color: t.ink }]}>{shown.label} over time</Text>
                <View style={styles.controls}>
                  <FilterChips options={RANGES.map(([id]) => ({ id, label: id }))} value={range} onChange={setRange} />
                  <FilterChips options={series} value={shown.id} onChange={setPicked} />
                </View>
                {points.length > 1 ? (
                  <>
                    <LineChart data={points.map((value, i) => ({ value, label: day(inRange[i].snapshot_date) }))} format={formatCompact} color={t.ink} />
                    <View style={styles.row}>
                      {[0, points.length - 1].map((i) => (
                        <View key={i} style={i ? styles.end : undefined}>
                          <Text style={[styles.meta, { color: t.inkFaint }]}>{day(inRange[i].snapshot_date)}</Text>
                          <Text style={[styles.figure, { color: t.ink }]}>{formatCompact(points[i])}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                ) : <Text style={[styles.meta, { color: t.inkFaint }]}>Not enough snapshots in this period.</Text>}
              </GlassCard>
            )}
            {snapshots.map((s, i) => {
              const prev = snapshots[i + 1]
              const change = prev ? snapshotNetWorthComparableTo(s, prev) - Number(prev.net_worth) : 0
              const Trend = change >= 0 ? TrendingUp : TrendingDown
              const split = splitOf(s)
              return (
                <GlassCard key={s.id} padding={16}>
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.meta, { color: t.inkFaint }]}>{day(s.snapshot_date)}</Text>
                      <Text style={[styles.value, { color: t.ink }]}>{formatCompact(Number(s.net_worth))}</Text>
                    </View>
                    {change !== 0 && (
                      <View style={[styles.change, { backgroundColor: t.sunken }]}>
                        <Trend size={12} color={t.ink} />
                        <Text style={[styles.meta, { color: t.ink }]}>
                          {Number(prev.net_worth) > 0 ? `${Math.abs((change / Number(prev.net_worth)) * 100).toFixed(1)}%` : formatCompact(Math.abs(change))}
                        </Text>
                      </View>
                    )}
                    <Pressable onPress={() => confirmDelete(s)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Delete snapshot from ${day(s.snapshot_date)}`}>
                      <Trash2 size={15} color={t.inkFaint} />
                    </Pressable>
                  </View>
                  <View style={[styles.row, styles.gap]}>
                    {([["Assets", s.total_assets], ["Liabilities", s.total_liabilities]] as const).map(([label, v]) => (
                      <View key={label} style={[styles.box, { backgroundColor: t.sunken }]}>
                        <Text style={[styles.meta, { color: t.inkFaint }]}>{label}</Text>
                        <Text style={[styles.figure, { color: t.ink }]}>{formatCompact(Number(v))}</Text>
                      </View>
                    ))}
                  </View>
                  {split.length > 0 && (
                    <>
                      <View style={[styles.bar, styles.gap]}>
                        {split.map(([id, v], k) => <View key={id} style={{ flex: v, backgroundColor: colors[k % colors.length] }} />)}
                      </View>
                      <View style={styles.legend}>
                        {split.map(([id, v], k) => (
                          <View key={id} style={styles.key}>
                            <View style={[styles.dot, { backgroundColor: colors[k % colors.length] }]} />
                            <Text style={[styles.meta, { color: t.inkMuted }]}>{partLabel(id)} {formatCompact(v)}</Text>
                          </View>
                        ))}
                      </View>
                    </>
                  )}
                </GlassCard>
              )
            })}
          </>
        )}
      </Screen>
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 20, fontWeight: "700" },
  figure: { fontSize: 14, fontWeight: "600" },
  controls: { gap: 8, marginVertical: 12 },
  end: { alignItems: "flex-end" },
  change: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  gap: { marginTop: 12 },
  box: { flex: 1, padding: 10, borderRadius: 8 },
  bar: { flexDirection: "row", height: 8, borderRadius: 4, overflow: "hidden", gap: 1.5 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 8 },
  key: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
})
