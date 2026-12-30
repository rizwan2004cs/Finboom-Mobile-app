// Dashboard. Same sections, order and layout as the website's /dashboard at phone width. All numbers come
// from lib/finance/dashboard.ts, which uses the website's own helpers, so the two always agree.

import { useCallback, useState } from "react"
import { BackHandler, RefreshControl, StyleSheet, View } from "react-native"
import { useFocusEffect, useRouter } from "expo-router"
import * as Haptics from "expo-haptics"
import {
  ArrowUpRight, Banknote, Camera, Clock, CreditCard, Download, HandCoins, Landmark, Plus, Receipt, Repeat,
  Target, TrendingDown, TrendingUp, Wallet, type LucideIcon,
} from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { DonutChart } from "@/components/charts/donut-chart"
import { LineChart } from "@/components/charts/line-chart"
import { AssetForm } from "@/components/forms/asset-form"
import { TransactionForm } from "@/components/forms/transaction-form"
import { ImportSheet } from "@/components/import/import-sheet"
import { RADIUS, useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { CHART_SERIES, CHART_SERIES_DARK } from "@/lib/chart-palette"
import { ASSET_CLASSES } from "@/lib/constants"
import { buildDashboard } from "@/lib/finance/dashboard"
import type {
  Account, Asset, Goal, Liability, PartyTransaction, Sip, SipPayment, Snapshot, Transaction,
} from "@/lib/types"

function CardHead({ title, Icon }: { title: string; Icon: LucideIcon }) {
  const t = useTheme()
  return (
    <View style={styles.head}>
      <Text style={[styles.cardTitle, { color: t.inkFaint }]}>{title}</Text>
      <Icon size={20} color={t.ink} strokeWidth={1.7} />
    </View>
  )
}

function ChartHead({ title, link, onPress }: { title: string; link: string; onPress: () => void }) {
  const t = useTheme()
  return (
    <View style={styles.head}>
      <Text style={[styles.chartTitle, { color: t.ink }]}>{title}</Text>
      <Pressable onPress={onPress} hitSlop={14} style={styles.link} accessibilityRole="button">
        <Text style={[styles.small, { color: t.inkFaint }]}>{link}</Text>
        <ArrowUpRight size={12} color={t.inkFaint} />
      </Pressable>
    </View>
  )
}

function AccountLine({ Icon, name, value }: { Icon: LucideIcon; name: string; value: string }) {
  const t = useTheme()
  return (
    <View style={styles.line}>
      <Icon size={14} color={t.inkFaint} strokeWidth={1.5} />
      <Text style={[styles.lineName, { color: t.inkFaint }]} numberOfLines={1}>{name}</Text>
      <Text style={[styles.lineValue, { color: t.ink }]}>{value}</Text>
    </View>
  )
}

/** A donut with its legend beside it, the way both dashboard charts are laid out. */
function DonutLegend({ rows, more }: { rows: { name: string; value: number; label: string; color: string }[]; more?: number }) {
  const t = useTheme()
  const listed = more ? rows.slice(0, 3) : rows
  return (
    <View style={styles.donutRow}>
      <DonutChart data={rows.map((r) => ({ value: r.value, color: r.color }))} size={124} strokeWidth={26} />
      <View style={styles.legend}>
        {listed.map((r) => (
          <View key={r.name} style={styles.legendRow}>
            <View style={[styles.dot, { backgroundColor: r.color }]} />
            <Text style={[styles.lineName, { color: t.inkFaint }]} numberOfLines={1}>{r.name}</Text>
            <Text style={[styles.lineValue, { color: t.ink }]}>{r.label}</Text>
          </View>
        ))}
        {more ? <Text style={[styles.small, { color: t.inkFaint }]}>+{more} more categories</Text> : null}
      </View>
    </View>
  )
}

function QuickAction({ label, Icon, onPress }: { label: string; Icon: LucideIcon; onPress: () => void }) {
  const t = useTheme()
  return (
    <Pressable
      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); onPress() }}
      style={[styles.qa, { backgroundColor: t.surface, borderColor: t.border }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon size={20} color={t.ink} strokeWidth={1.5} />
      <Text style={[styles.small, { color: t.inkFaint, fontWeight: "500" }]}>{label}</Text>
    </Pressable>
  )
}

export default function DashboardScreen() {
  const [sheet, setSheet] = useState<"expense" | "asset" | "import" | null>(null)
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  // Home is the root: Back leaves the app instead of replaying every screen visited.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { BackHandler.exitApp(); return true })
    return () => sub.remove()
  }, []))

  const go = (href: string) => () => router.push(href as never)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const enabled = !!activeProfile
  const q = { filters, enabled }

  const { data: assets = [], isPending: assetsPending } = useOfflineQuery<Asset>("assets", user?.id, q)
  const { data: liabilities = [], isPending: liabilitiesPending } = useOfflineQuery<Liability>("liabilities", user?.id, q)
  const { data: accounts = [], isPending: accountsPending } = useOfflineQuery<Account>("accounts", user?.id, q)
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, q)
  const { data: goals = [] } = useOfflineQuery<Goal>("goals", user?.id, q)
  const { data: sips = [] } = useOfflineQuery<Sip>("sips", user?.id, q)
  const { data: sipPayments = [] } = useOfflineQuery<SipPayment>("sip_payments", user?.id, { enabled })
  // Party rows carry no profile_id; the dashboard scopes them through the linked transaction.
  const { data: partyTransactions = [] } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id, { enabled })
  const { data: snapshots = [] } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    ...q,
    order: { column: "snapshot_date", ascending: true },
  })

  const d = buildDashboard({ assets, liabilities, accounts, transactions, snapshots, partyTransactions, goals, sips, sipPayments })
  const { wealth } = d
  const change = d.netWorthChangePct
  const trend = snapshots.map((x) => Number(x.net_worth) || 0)
  const series = t.scheme === "dark" ? CHART_SERIES_DARK : CHART_SERIES
  const color = (i: number) => series[i % series.length]

  const allocation = ASSET_CLASSES
    .map((c) => ({ name: c.label as string, value: assets.filter((a) => a.asset_class === c.id).reduce((x, a) => x + Number(a.current_value), 0) }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((c, i) => ({ ...c, color: color(i), label: `${Math.round((c.value / (wealth.investments || 1)) * 100)}%` }))
  const spend = d.spending
  const spendRows = spend.top.map((c, i) => ({ ...c, color: color(i), label: formatCompact(c.value) }))
  const { cards, nextDue, totalOutstanding } = d.cards
  const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })

  return (
    <>
      <Screen
        loading={assetsPending || liabilitiesPending || accountsPending || transactionsPending} skeleton="home"
        title="Dashboard"
        hideHeading
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <GlassCard padding={0}>
          <View style={styles.panel}>
            <Text mono style={[styles.label, { color: t.inkFaint }]}>NET WORTH</Text>
            <Text mono style={[styles.netWorth, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{formatCompact(wealth.netWorth)}</Text>
            {change !== null && change !== 0 && (
              <View style={styles.change}>
                {change > 0 ? <TrendingUp size={14} color={t.positive} /> : <TrendingDown size={14} color={t.negative} />}
                <Text mono style={[styles.changeText, { color: change > 0 ? t.positive : t.negative }]}>{change > 0 ? "+" : "−"}{Math.abs(change).toFixed(1)}%</Text>
                <Text mono style={[styles.changeText, { color: t.inkFaint }]}>from last month</Text>
              </View>
            )}
          </View>
          <View style={[styles.panel, { borderTopWidth: 1, borderTopColor: t.border }]}>
            <View style={styles.labelRow}><Wallet size={14} color={t.inkFaint} strokeWidth={1.7} /><Text mono style={[styles.label, { color: t.inkFaint }]}>TOTAL ASSETS</Text></View>
            <Text mono style={[styles.total, { color: t.ink }]}>{formatCompact(wealth.totalAssets)}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>
              {formatCompact(wealth.investments)} in {d.investmentCount} investment{d.investmentCount === 1 ? "" : "s"}
              {wealth.cashAndBank !== 0 ? ` · ${formatCompact(wealth.cashAndBank)} cash & bank` : ""}
            </Text>
          </View>
          <View style={[styles.panel, { borderTopWidth: 1, borderTopColor: t.border }]}>
            <View style={styles.labelRow}><CreditCard size={14} color={t.inkFaint} strokeWidth={1.7} /><Text mono style={[styles.label, { color: t.inkFaint }]}>LIABILITIES</Text></View>
            <Text mono style={[styles.total, { color: t.ink }]}>{formatCompact(wealth.totalLiabilities)}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>
              {d.loanCount} active loan{d.loanCount === 1 ? "" : "s"}{d.cardDuesShown > 0 ? ` · ${formatCompact(d.cardDuesShown)} card dues` : ""}
            </Text>
          </View>
        </GlassCard>

        {d.cashAccounts.length > 0 && (
          <Pressable onPress={go("/accounts")} pressScale={0.99} accessibilityRole="button" accessibilityLabel="Cash and bank">
            <GlassCard padding={20}>
              <CardHead title="Cash & Bank" Icon={Landmark} />
              <Text style={[styles.big, { color: t.ink }]}>{formatCompact(wealth.cashAndBank)}</Text>
              {d.cashAccounts.slice(0, 3).map(({ account, balance }) => (
                <AccountLine key={account.id} Icon={account.type === "cash" ? Banknote : Landmark} name={account.name} value={formatCompact(balance)} />
              ))}
              {d.cashAccounts.length > 3 && <Text style={[styles.small, { color: t.inkFaint }]}>+{d.cashAccounts.length - 3} more</Text>}
            </GlassCard>
          </Pressable>
        )}

        {cards.length > 0 && (
          <Pressable onPress={go("/accounts")} pressScale={0.99} accessibilityRole="button" accessibilityLabel="Credit card bills">
            <GlassCard padding={20}>
              <CardHead title="Credit Card Bills" Icon={CreditCard} />
              <Text style={[styles.big, { color: totalOutstanding > 0 ? t.negative : t.ink }]}>{totalOutstanding > 0 ? formatCompact(totalOutstanding) : "No dues"}</Text>
              {nextDue?.dueDate && (
                <Text style={[styles.due, { color: (nextDue.daysToDue ?? 99) <= 3 ? t.negative : t.inkFaint }]}>
                  {nextDue.account.name} due {shortDate(nextDue.dueDate)}{nextDue.daysToDue === 0 ? " · today" : nextDue.daysToDue ? ` · in ${nextDue.daysToDue}d` : ""}
                </Text>
              )}
              {cards.slice(0, 3).map((c) => (
                <AccountLine key={c.account.id} Icon={CreditCard} name={c.account.name} value={c.outstanding > 0 ? formatCompact(c.outstanding) : "Paid"} />
              ))}
            </GlassCard>
          </Pressable>
        )}

        {(d.totalReceivable > 0 || d.receivableIn30 > 0) && [
          { label: "TOTAL RECEIVABLE", value: d.totalReceivable, sub: "from parties", Icon: HandCoins },
          { label: "RECEIVABLE IN 30 DAYS", value: d.receivableIn30, sub: "upcoming dues", Icon: Clock },
        ].map((r) => (
          <Pressable key={r.label} onPress={go("/parties")} pressScale={0.99} accessibilityRole="button">
            <GlassCard padding={20}>
              <View style={styles.head}><Text mono style={[styles.label, { color: t.inkFaint }]}>{r.label}</Text><r.Icon size={16} color={t.inkFaint} strokeWidth={1.7} /></View>
              <Text mono style={[styles.receivable, { color: t.ink }]}>{formatCompact(r.value)}</Text>
              <Text style={[styles.small, { color: t.inkFaint }]}>{r.sub}</Text>
            </GlassCard>
          </Pressable>
        ))}

        {d.sipsDue.count > 0 && (
          <Pressable onPress={go("/sips")} pressScale={0.99} accessibilityRole="button">
            <GlassCard padding={20}>
              <CardHead title="SIPs due this month" Icon={Repeat} />
              <Text style={[styles.big, { color: t.ink }]}>{formatCompact(d.sipsDue.amount)}</Text>
              <Text style={[styles.small, { color: t.inkFaint }]}>{d.sipsDue.count} SIP{d.sipsDue.count > 1 ? "s" : ""} remaining · next on day {d.sipsDue.nextDay}</Text>
            </GlassCard>
          </Pressable>
        )}

        {trend.length >= 2 && (
          <GlassCard padding={20}>
            <ChartHead title="Net Worth Trend" link="View all" onPress={go("/snapshots")} />
            <LineChart data={trend} height={150} color={t.ink} />
          </GlassCard>
        )}

        {allocation.length > 0 && (
          <GlassCard padding={20}>
            <ChartHead title="Asset Allocation" link="Manage" onPress={go("/assets")} />
            <DonutLegend rows={allocation} />
          </GlassCard>
        )}

        <GlassCard padding={20}>
          <ChartHead title="Spending This Month" link="All transactions" onPress={go("/transactions")} />
          {spend.total === 0 ? (
            <Text style={[styles.small, { color: t.inkFaint }]}>No spending logged yet this month.</Text>
          ) : (
            <>
              <View style={styles.spendRow}>
                <Text style={[styles.spend, { color: t.ink }]}>{formatCompact(spend.total)}</Text>
                {spend.changePct !== null && (
                  <View style={styles.link}>
                    {spend.changePct <= 0 ? <TrendingDown size={13} color={t.positive} /> : <TrendingUp size={13} color={t.negative} />}
                    <Text style={[styles.small, { color: spend.changePct <= 0 ? t.positive : t.negative }]}>{spend.changePct > 0 ? "+" : "−"}{Math.abs(Math.round(spend.changePct))}% vs last month</Text>
                  </View>
                )}
              </View>
              <DonutLegend rows={spendRows} more={Math.max(0, spendRows.length - 3)} />
            </>
          )}
        </GlassCard>

        {d.goals.length > 0 && (
          <GlassCard padding={20}>
            <ChartHead title="Goals Progress" link="View all" onPress={go("/goals")} />
            {d.goals.map(({ goal, progress }) => (
              <View key={goal.id} style={styles.goal}>
                <Target size={20} color={t.ink} strokeWidth={1.6} />
                <View style={styles.goalBody}>
                  <View style={styles.head0}>
                    <Text style={[styles.goalName, { color: t.ink }]} numberOfLines={1}>{goal.name}</Text>
                    <Text style={[styles.small, { color: t.inkFaint }]}>{progress.toFixed(0)}%</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: t.sunken }]}>
                    <View style={[styles.fill, { width: `${Math.min(100, progress)}%`, backgroundColor: t.ink }]} />
                  </View>
                </View>
              </View>
            ))}
          </GlassCard>
        )}

        <View style={styles.qaGrid}>
          <QuickAction label="Add Asset" Icon={Plus} onPress={() => setSheet("asset")} />
          <QuickAction label="Log Expense" Icon={Receipt} onPress={() => setSheet("expense")} />
        </View>
        <View style={styles.qaGrid}>
          <QuickAction label="Take Snapshot" Icon={Camera} onPress={go("/snapshots")} />
          <QuickAction label="Import Data" Icon={Download} onPress={() => setSheet("import")} />
        </View>
      </Screen>
      {sheet === "expense" && <TransactionForm visible onClose={() => setSheet(null)} />}
      {sheet === "asset" && <AssetForm visible onClose={() => setSheet(null)} />}
      {sheet === "import" && <ImportSheet visible onClose={() => setSheet(null)} />}
    </>
  )
}

const styles = StyleSheet.create({
  panel: { padding: 20, gap: 6 },
  label: { fontSize: 11, letterSpacing: 0.9 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  netWorth: { fontSize: 40, letterSpacing: -1 },
  change: { flexDirection: "row", alignItems: "center", gap: 6 },
  changeText: { fontSize: 13 },
  total: { fontSize: 22 },
  small: { fontSize: 12, lineHeight: 17 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  head0: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cardTitle: { fontSize: 14, fontWeight: "500" },
  chartTitle: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2 },
  link: { flexDirection: "row", alignItems: "center", gap: 4 },
  big: { fontSize: 28, fontWeight: "600", letterSpacing: -0.5, marginTop: 8, marginBottom: 4 },
  due: { fontSize: 12, fontWeight: "500", marginBottom: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 3 },
  lineName: { flex: 1, fontSize: 12 },
  lineValue: { fontSize: 12, fontWeight: "500" },
  receivable: { fontSize: 26, marginTop: 6, marginBottom: 2 },
  donutRow: { flexDirection: "row", alignItems: "center", gap: 20, marginTop: 18 },
  legend: { flex: 1, gap: 10 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  spendRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12 },
  spend: { fontSize: 24, fontWeight: "600", letterSpacing: -0.4 },
  goal: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  goalBody: { flex: 1 },
  goalName: { fontSize: 14, fontWeight: "500", flexShrink: 1 },
  track: { height: 8, borderRadius: 4, overflow: "hidden", marginTop: 6 },
  fill: { height: 8, borderRadius: 4 },
  qaGrid: { flexDirection: "row", gap: 14 },
  qa: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, minHeight: 104, borderWidth: 1, borderRadius: RADIUS.card },
})
