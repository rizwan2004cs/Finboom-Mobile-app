// Dashboard overview. Mirrors the website's /dashboard page section for section: net worth with the
// change since last month, cash & bank, credit card bills, receivables, SIPs due, allocation,
// spending this month and goals. All numbers come from lib/finance/dashboard.ts, which uses the same
// helpers as the website, so the two always agree.

import { useState } from "react"
import * as Haptics from "expo-haptics"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Camera, ChevronRight, Plus, Receipt, type LucideIcon } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { Stat } from "@/components/ui/stat"
import { DonutChart } from "@/components/charts/donut-chart"
import { LineChart } from "@/components/charts/line-chart"
import { AssetForm } from "@/components/forms/asset-form"
import { TransactionForm } from "@/components/forms/transaction-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { computeMacroAllocation, MACRO_LABELS, type AssetLike, type MacroBucket } from "@/lib/finance/portfolio"
import { CHART_SERIES } from "@/lib/chart-palette"
import { buildDashboard } from "@/lib/finance/dashboard"
import { formatLedgerBalance } from "@/lib/finance/accounts"
import type {
  Account, Asset, Goal, Liability, PartyTransaction, Sip, SipPayment, Snapshot, Transaction,
} from "@/lib/types"

const MACRO_HEX: Record<MacroBucket, string> = {
  equity: CHART_SERIES[0],
  debt: CHART_SERIES[1],
  gold: CHART_SERIES[2],
  real_estate: CHART_SERIES[3],
  cash: CHART_SERIES[5],
  other: CHART_SERIES[7],
}

const dueText = (days: number | null) =>
  days === null ? "" : days === 0 ? "due today" : days > 0 ? `due in ${days}d` : `${-days}d overdue`

function SectionHeader({ title, onPress, link, strong }: { title: string; onPress?: () => void; link?: string; strong?: boolean }) {
  const t = useTheme()
  return (
    <View style={styles.sectionHead}>
      <Text style={strong ? [styles.sectionTitleStrong, { color: t.ink }] : [styles.sectionTitle, { color: t.inkMuted }]}>{title}</Text>
      {onPress && (
        <Pressable onPress={onPress} hitSlop={8} style={styles.linkRow}>
          <Text style={[styles.link, { color: t.inkMuted }]}>{link ?? "View all"}</Text>
          <ChevronRight size={14} color={t.inkMuted} />
        </Pressable>
      )}
    </View>
  )
}

function Line({ left, sub, right, rightColor }: { left: string; sub?: string; right: string; rightColor?: string }) {
  const t = useTheme()
  return (
    <View style={styles.line}>
      <View style={styles.lineLeft}>
        <Text style={[styles.lineName, { color: t.ink }]} numberOfLines={1}>{left}</Text>
        {sub ? <Text style={[styles.lineSub, { color: t.inkMuted }]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <Text style={[styles.lineValue, { color: rightColor ?? t.ink }]}>{right}</Text>
    </View>
  )
}

function QuickAction({ label, Icon, onPress }: { label: string; Icon: LucideIcon; onPress: () => void }) {
  const t = useTheme()
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
        onPress()
      }}
      style={({ pressed }) => [styles.qa, { backgroundColor: t.glass, borderColor: t.border, opacity: pressed ? 0.7 : 1 }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon size={20} color={t.ink} strokeWidth={1.7} />
      <Text style={[styles.qaLabel, { color: t.inkMuted }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  )
}

export default function DashboardScreen() {
  const [sheet, setSheet] = useState<"expense" | "asset" | null>(null)
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const go = (href: string) => () => router.push(href as never)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const enabled = !!activeProfile
  const q = { filters, enabled }

  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, q)
  const { data: liabilities = [] } = useOfflineQuery<Liability>("liabilities", user?.id, q)
  const { data: accounts = [] } = useOfflineQuery<Account>("accounts", user?.id, q)
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, q)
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
  const macro = computeMacroAllocation(assets as unknown as AssetLike[])
  const trend = snapshots.map((s) => Number(s.net_worth) || 0)
  const change = d.netWorthChangePct

  const greeting = user?.firstName ? `Hi, ${user.firstName}` : "Dashboard"
  const showReceivable = d.totalReceivable > 0 || d.receivableIn30 > 0
  const spend = d.spending

  return (
    <>
    <Screen
      title={greeting}
      refreshControl={
        <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
      }
    >
      <Text style={[styles.subtitle, { color: t.inkMuted }]}>Here&apos;s your financial overview</Text>

      <View style={styles.qaRow}>
        <QuickAction label="Log expense" Icon={Receipt} onPress={() => setSheet("expense")} />
        <QuickAction label="Add asset" Icon={Plus} onPress={() => setSheet("asset")} />
        <QuickAction label="Snapshot" Icon={Camera} onPress={go("/snapshots")} />
      </View>

      <GlassCard padding={0}>
        <View style={styles.netTop}>
          <Text mono style={[styles.eyebrow, { color: t.inkFaint }]}>NET WORTH</Text>
          <Text mono style={[styles.netValue, { color: t.ink }]} adjustsFontSizeToFit numberOfLines={1}>
            {formatCompact(wealth.netWorth)}
          </Text>
          {change !== null && (
            <Text mono style={[styles.change, { color: change >= 0 ? t.positive : t.negative }]}>
              {change >= 0 ? "▲ +" : "▼ −"}{Math.abs(change).toFixed(1)}% from last month
            </Text>
          )}
          {trend.length >= 2 && <LineChart data={trend} height={96} color={t.ink} />}
        </View>
        <View style={[styles.split, { borderTopColor: t.border }]}>
          <View style={[styles.splitCell, { borderRightColor: t.border, borderRightWidth: 1 }]}>
            <Text mono style={[styles.eyebrow, { color: t.inkFaint }]}>TOTAL ASSETS</Text>
            <Text mono style={[styles.splitValue, { color: t.ink }]} adjustsFontSizeToFit numberOfLines={1}>
              {formatCompact(wealth.totalAssets)}
            </Text>
            <Text style={[styles.splitSub, { color: t.inkFaint }]} numberOfLines={2}>
              {formatCompact(wealth.investments)} in {d.investmentCount} investments · {formatCompact(wealth.cashAndBank)} cash &amp; bank
            </Text>
          </View>
          <View style={styles.splitCell}>
            <Text mono style={[styles.eyebrow, { color: t.inkFaint }]}>LIABILITIES</Text>
            <Text mono style={[styles.splitValue, { color: t.ink }]} adjustsFontSizeToFit numberOfLines={1}>
              {formatCompact(wealth.totalLiabilities)}
            </Text>
            <Text style={[styles.splitSub, { color: t.inkFaint }]} numberOfLines={2}>
              {d.loanCount} active loans · {formatCompact(d.cardDuesShown)} card dues
            </Text>
          </View>
        </View>
      </GlassCard>

      {d.cashAccounts.length > 0 && (
        <Pressable onPress={go("/accounts")}>
          <GlassCard>
            <SectionHeader title="Cash & Bank" onPress={go("/accounts")} />
            <Text style={[styles.bigValue, { color: t.ink }]}>{formatCompact(wealth.cashAndBank)}</Text>
            {d.cashAccounts.slice(0, 3).map(({ account, balance }) => (
              <Line
                key={account.id}
                left={account.name}
                right={formatLedgerBalance(false, balance, formatCompact)}
                rightColor={balance < 0 ? t.negative : t.ink}
              />
            ))}
            {d.cashAccounts.length > 3 && (
              <Text style={[styles.more, { color: t.inkMuted }]}>+{d.cashAccounts.length - 3} more</Text>
            )}
          </GlassCard>
        </Pressable>
      )}

      {d.cards.cards.length > 0 && (
        <Pressable onPress={go("/accounts")}>
          <GlassCard>
            <SectionHeader title="Credit Card Bills" onPress={go("/accounts")} />
            <Text style={[styles.bigValue, { color: d.cards.totalOutstanding > 0 ? t.negative : t.ink }]}>
              {formatCompact(d.cards.totalOutstanding)}
            </Text>
            {d.cards.nextDue && (
              <Text style={[styles.more, { color: t.inkMuted }]}>
                {d.cards.nextDue.account.name} {dueText(d.cards.nextDue.daysToDue)}
              </Text>
            )}
            {d.cards.cards.map((c) => (
              <Line
                key={c.account.id}
                left={c.account.name}
                sub={c.outstanding > 0 ? dueText(c.daysToDue) : undefined}
                right={c.outstanding > 0 ? formatCompact(c.outstanding) : "Paid"}
                rightColor={c.outstanding > 0 ? t.negative : t.positive}
              />
            ))}
          </GlassCard>
        </Pressable>
      )}

      {showReceivable && (
        <Pressable onPress={go("/parties")}>
          <GlassCard>
            <SectionHeader title="Receivable" onPress={go("/parties")} />
            <View style={styles.statRow}>
              <Stat label="Total receivable" value={formatCompact(d.totalReceivable)} tone="positive" />
              <Stat label="Due in 30 days" value={formatCompact(d.receivableIn30)} />
            </View>
          </GlassCard>
        </Pressable>
      )}

      {d.sipsDue.count > 0 && (
        <Pressable onPress={go("/sips")}>
          <GlassCard>
            <SectionHeader title="SIPs due this month" onPress={go("/sips")} />
            <Text style={[styles.bigValue, { color: t.ink }]}>{formatCompact(d.sipsDue.amount)}</Text>
            <Text style={[styles.more, { color: t.inkMuted }]}>
              {d.sipsDue.count} SIP{d.sipsDue.count > 1 ? "s" : ""} remaining · next on day {d.sipsDue.nextDay}
            </Text>
          </GlassCard>
        </Pressable>
      )}

      <GlassCard>
        <SectionHeader strong title="Asset Allocation" onPress={go("/assets")} link="Manage" />
        {macro.length === 0 ? (
          <Text style={[styles.empty, { color: t.inkFaint }]}>Add assets to see your allocation.</Text>
        ) : (
          <View style={styles.allocWrap}>
            <DonutChart
              data={macro.map((s) => ({ value: s.value, color: MACRO_HEX[s.bucket] }))}
              size={150}
              centerLabel={formatCompact(wealth.investments)}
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

      <GlassCard>
        <SectionHeader strong title="Spending This Month" onPress={go("/transactions")} link="All transactions" />
        {spend.total === 0 ? (
          <Text style={[styles.empty, { color: t.inkFaint }]}>No spending logged yet this month.</Text>
        ) : (
          <>
            <Text style={[styles.bigValue, { color: t.ink }]}>{formatCompact(spend.total)}</Text>
            {spend.changePct !== null && (
              <Text style={[styles.more, { color: spend.changePct <= 0 ? t.positive : t.negative }]}>
                {spend.changePct <= 0 ? "▼" : "▲"} {Math.abs(Math.round(spend.changePct))}% vs last month
              </Text>
            )}
            {spend.top.slice(0, 3).map((c) => (
              <Line key={c.name} left={c.name} right={formatCompact(c.value)} />
            ))}
            {spend.top.length > 3 && (
              <Text style={[styles.more, { color: t.inkMuted }]}>+{spend.top.length - 3} more categories</Text>
            )}
          </>
        )}
      </GlassCard>

      {d.goals.length > 0 && (
        <GlassCard>
          <SectionHeader strong title="Goals Progress" onPress={go("/goals")} />
          {d.goals.map(({ goal, progress }) => (
            <View key={goal.id} style={styles.goal}>
              <View style={styles.goalTop}>
                <Text style={[styles.lineName, { color: t.ink }]} numberOfLines={1}>{goal.name}</Text>
                <Text style={[styles.lineSub, { color: t.inkMuted }]}>{progress.toFixed(0)}%</Text>
              </View>
              <View style={[styles.track, { backgroundColor: t.glass }]}>
                <View style={[styles.fill, { width: `${Math.min(100, progress)}%`, backgroundColor: t.ink }]} />
              </View>
            </View>
          ))}
        </GlassCard>
      )}
    </Screen>
    {sheet === "expense" && <TransactionForm visible onClose={() => setSheet(null)} />}
    {sheet === "asset" && <AssetForm visible onClose={() => setSheet(null)} />}
    </>
  )
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 14, marginTop: -4 },
  qaRow: { flexDirection: "row", gap: 10 },
  qa: { flex: 1, alignItems: "center", gap: 6, paddingVertical: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  qaLabel: { fontSize: 12, fontWeight: "500" },
  netTop: { padding: 16, gap: 6 },
  eyebrow: { fontSize: 11, letterSpacing: 0.9 },
  netValue: { fontSize: 44, fontWeight: "400", letterSpacing: -1.2 },
  split: { flexDirection: "row", borderTopWidth: 1 },
  splitCell: { flex: 1, padding: 16, gap: 4 },
  splitValue: { fontSize: 22, fontWeight: "400", letterSpacing: -0.4 },
  splitSub: { fontSize: 12, lineHeight: 16 },
  change: { fontSize: 12, fontWeight: "500", marginBottom: 6 },
  statRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, gap: 16 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "500" },
  sectionTitleStrong: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2 },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  link: { fontSize: 12, fontWeight: "500" },
  bigValue: { fontSize: 26, fontWeight: "600", letterSpacing: -0.5, marginBottom: 6 },
  more: { fontSize: 12, marginTop: 4 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingVertical: 6 },
  lineLeft: { flex: 1, gap: 1 },
  lineName: { fontSize: 14, fontWeight: "600" },
  lineSub: { fontSize: 12 },
  lineValue: { fontSize: 14, fontWeight: "700" },
  empty: { fontSize: 14 },
  allocWrap: { alignItems: "center", gap: 16 },
  legend: { alignSelf: "stretch", gap: 9 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 14, fontWeight: "600", flex: 1 },
  legendPct: { fontSize: 13, fontWeight: "600" },
  goal: { marginBottom: 12 },
  goalTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  track: { height: 6, borderRadius: 3, overflow: "hidden", marginTop: 6 },
  fill: { height: 6, borderRadius: 3 },
})
