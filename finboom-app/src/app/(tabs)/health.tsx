// Financial Health Check, section for section like the website: the Wealth Check gauge with its dimensions,
// the three essentials (term cover, health cover, emergency fund), save, then actions and recommendations.
// The score comes from the website's own lib/finance/wealth-check.ts.

import { goBack } from "@/lib/go-back"
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import Svg, { Circle } from "react-native-svg"
import { CircleCheck, Heart, Info, Shield, TriangleAlert, type LucideIcon } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { Field, TextField, Toggle } from "@/components/ui/field"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { Text } from "@/components/ui/text"
import { useTheme, type ThemeTokens } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation } from "@/hooks/use-offline-mutation"
import {
  averageMonthlyCashflow, computeWealthCheck, EMERGENCY_FUND_TARGET_MONTHS, emergencyFundMonths,
} from "@/lib/finance/wealth-check"
import type { Account, Asset, Goal, HealthCheck, Liability, Transaction } from "@/lib/types"

type HealthRow = HealthCheck & { id?: string }
const EMPTY: HealthRow = {
  has_term_insurance: false, term_insurance_cover: 0, has_health_insurance: false,
  health_insurance_cover: 0, emergency_fund_months: 0, monthly_expenses: 0,
}

/** The score ramp: strong, fair, weak. The number and grade always sit beside it. */
const ramp = (t: ThemeTokens, score: number) => (score >= 80 ? t.positive : score >= 45 ? t.accent : t.negative)

function Bar({ score }: { score: number }) {
  const t = useTheme()
  return (
    <View style={[styles.track, { backgroundColor: t.wash }]}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: ramp(t, score) }]} />
    </View>
  )
}

function Gauge({ score }: { score: number }) {
  const t = useTheme()
  const c = 2 * Math.PI * 42
  return (
    <View style={styles.gauge}>
      <Svg width={112} height={112} viewBox="0 0 100 100" style={styles.rotated}>
        <Circle cx={50} cy={50} r={42} fill="none" stroke={t.border} strokeWidth={5} />
        {score > 0 && <Circle cx={50} cy={50} r={42} fill="none" stroke={ramp(t, score)} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${(score / 100) * c} ${c}`} />}
      </Svg>
      <View style={styles.gaugeText}>
        <Text mono style={[styles.score, { color: ramp(t, score) }]}>{score}</Text>
        <Text mono style={[styles.of, { color: t.inkFaint }]}>/ 100</Text>
      </View>
    </View>
  )
}

/** Numeric field that keeps what is being typed ("2.") and follows outside changes (a saved value loading). */
function NumberInput({ value, onChange, placeholder }: { value: number; onChange: (n: number) => void; placeholder: string }) {
  const show = (n: number) => (n ? String(Math.round(n * 100) / 100) : "")
  const [text, setText] = useState(show(value))
  const sent = useRef(value)
  useEffect(() => {
    if (Math.abs(value - sent.current) > 0.005) { sent.current = value; setText(show(value)) }
  }, [value])
  return (
    <TextField
      value={text}
      placeholder={placeholder}
      keyboardType="decimal-pad"
      onChangeText={(v) => {
        const clean = v.replace(/[^\d.]/g, "")
        const n = Number(clean)
        if (!Number.isFinite(n)) return
        setText(clean); sent.current = n; onChange(n)
      }}
    />
  )
}

function Essential({ Icon, title, hint, score, children }: { Icon: LucideIcon; title: string; hint: string; score: number; children: ReactNode }) {
  const t = useTheme()
  return (
    <GlassCard padding={20}>
      <View style={styles.essHead}>
        <Icon size={20} color={t.ink} strokeWidth={1.6} />
        <View style={styles.flex}>
          <Text style={[styles.essTitle, { color: t.ink }]}>{title}</Text>
          <Text style={[styles.small, { color: t.inkFaint }]}>{hint}</Text>
        </View>
        {score >= 80 ? <CircleCheck size={20} color={t.ink} strokeWidth={1.7} /> : <TriangleAlert size={20} color={t.inkFaint} strokeWidth={1.7} />}
      </View>
      <View style={styles.essBody}>{children}<Bar score={score} /></View>
    </GlassCard>
  )
}

export default function HealthScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact, symbol, currency, toINR, convert } = useCurrency()
  const [health, setHealth] = useState<HealthRow>(EMPTY)

  const q = { filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined, enabled: !!activeProfile }
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, q)
  const { data: assets = [], isPending: assetsPending } = useOfflineQuery<Asset>("assets", user?.id, q)
  const { data: liabilities = [], isPending: liabilitiesPending } = useOfflineQuery<Liability>("liabilities", user?.id, q)
  const { data: goals = [] } = useOfflineQuery<Goal>("goals", user?.id, q)
  const { data: accounts = [], isPending: accountsPending } = useOfflineQuery<Account>("accounts", user?.id, q)
  const { data: rows, isSuccess, isPending: rowsPending } = useOfflineQuery<HealthCheck & { id: string }>("health_checks", user?.id, q)

  // Load the saved answers, and clear them when switching to a profile that has none.
  useEffect(() => {
    if (isSuccess) setHealth(rows?.[0] ?? EMPTY)
  }, [isSuccess, rows])

  const messages = { successMessage: "Health check saved", errorMessage: "Couldn't save your health check. Please try again." }
  const insert = useInsertMutation<HealthCheck & { id: string }>("health_checks", messages)
  const update = useUpdateMutation<HealthCheck & { id: string }>("health_checks", messages)
  const set = (patch: Partial<HealthRow>) => setHealth((h) => ({ ...h, ...patch }))

  const monthlyIncome = useMemo(() => averageMonthlyCashflow(transactions, "income"), [transactions])
  const check = useMemo(
    () => computeWealthCheck({ assets, liabilities, transactions, goals, health, monthlyIncome, accounts }),
    [assets, liabilities, transactions, goals, health, monthlyIncome, accounts],
  )
  const fund = useMemo(() => emergencyFundMonths({ health, accounts, transactions }), [health, accounts, transactions])
  const derived = fund.source === "derived"

  const annual = monthlyIncome * 12
  const idealTerm = annual * 10
  const idealHealth = Math.max(500000, annual * 0.5)
  // Without an income estimate, term cover can't be judged: score it as unknown (0), not as full marks.
  const termScore = health.has_term_insurance && idealTerm > 0 ? Math.min(100, (health.term_insurance_cover / idealTerm) * 100) : 0
  const healthScore = health.has_health_insurance ? Math.min(100, (health.health_insurance_cover / idealHealth) * 100) : 0
  const emergency = check.dimensions.find((d) => d.key === "emergency")
  const emergencyScore = emergency?.score ?? 0
  const overall = Math.round((termScore + healthScore + emergencyScore) / 3)

  const actions = check.dimensions.filter((d) => d.action).sort((a, b) => a.score - b.score).slice(0, 3)
  const advice = [
    !health.has_term_insurance && "Get term insurance immediately. Cover should be at least 10x your annual income.",
    health.has_term_insurance && termScore < 80 && `Consider increasing your term cover to at least ${formatCompact(idealTerm)}.`,
    !health.has_health_insurance && `Get health insurance with at least ${formatCompact(500000)} cover. Medical costs are rising rapidly.`,
    emergency?.action,
    overall >= 80 && "You're doing great! Consider reviewing your coverage annually.",
  ].filter((x): x is string => !!x)

  const save = async () => {
    if (!user || !activeProfile) return
    const { id, has_term_insurance, term_insurance_cover, has_health_insurance, health_insurance_cover, emergency_fund_months, monthly_expenses } = health
    const data = {
      user_id: user.id, profile_id: activeProfile.id, has_term_insurance, term_insurance_cover, has_health_insurance,
      health_insurance_cover, emergency_fund_months, monthly_expenses, updated_at: new Date().toISOString(),
    }
    if (id) await update.mutateAsync({ id, data })
    else {
      const res = await insert.mutateAsync(data)
      if (res?.data?.id) set({ id: res.data.id })
    }
  }

  const bullet = (key: string, content: ReactNode) => (
    <View key={key} style={styles.bulletRow}>
      <Text style={{ color: t.inkFaint }}>•</Text>
      <Text style={[styles.bulletText, { color: t.inkMuted }]}>{content}</Text>
    </View>
  )
  const need = derived ? fund.monthlyExpense : health.monthly_expenses

  return (
    <Screen loading={transactionsPending || assetsPending || liabilitiesPending || accountsPending || rowsPending} skeleton="health" title="Financial Health Check" subtitle="Are you financially protected?" onBack={goBack}>
      <GlassCard padding={20}>
        <View style={styles.hero}>
          <Gauge score={check.score} />
          <View style={styles.flex}>
            <Text mono style={[styles.label, { color: t.inkFaint }]}>WEALTH CHECK</Text>
            <Text style={[styles.grade, { color: t.ink }]}>{check.grade}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>Allocation, protection, tax, debt, savings &amp; goals</Text>
          </View>
        </View>
        <View style={styles.dims}>
          {check.dimensions.map((d) => (
            <View key={d.key}>
              <View style={styles.dimHead}>
                <Text style={[styles.dimLabel, { color: t.ink }]}>{d.label}</Text>
                <Text mono style={[styles.dimScore, { color: d.status === "strong" ? t.positive : d.status === "fair" ? t.accent : t.negative }]}>{d.score}</Text>
              </View>
              <Bar score={d.score} />
              <Text style={[styles.small, { color: t.inkFaint }]}>{d.detail}</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <Essential Icon={Shield} title="Term Insurance" hint="Recommended: 10x annual income" score={termScore}>
        <Toggle label="I have term insurance" value={health.has_term_insurance} onValueChange={(v) => set({ has_term_insurance: v })} />
        {health.has_term_insurance && (
          <Field label={`Cover amount (${symbol})`} hint={idealTerm > 0 ? `Ideal: ${formatCompact(idealTerm)} (10x your estimated income)` : undefined}>
            <NumberInput value={convert(health.term_insurance_cover)} onChange={(n) => set({ term_insurance_cover: toINR(n, currency) })} placeholder="e.g. 10000000" />
          </Field>
        )}
      </Essential>

      <Essential Icon={Heart} title="Health Insurance" hint={`Min ${formatCompact(500000)} or 50% of annual income`} score={healthScore}>
        <Toggle label="I have health insurance" value={health.has_health_insurance} onValueChange={(v) => set({ has_health_insurance: v })} />
        {health.has_health_insurance && (
          <Field label={`Cover amount (${symbol})`}>
            <NumberInput value={convert(health.health_insurance_cover)} onChange={(n) => set({ health_insurance_cover: toINR(n, currency) })} placeholder="e.g. 500000" />
          </Field>
        )}
      </Essential>

      <Essential Icon={TriangleAlert} title="Emergency Fund" hint={`Recommended: ${EMERGENCY_FUND_TARGET_MONTHS} months of expenses`} score={emergencyScore}>
        <Field label={`Monthly expenses (${symbol})`}>
          <NumberInput value={convert(health.monthly_expenses)} onChange={(n) => set({ monthly_expenses: toINR(n, currency) })} placeholder="e.g. 50000" />
        </Field>
        {derived ? (
          <View style={styles.dimHead}>
            <Text style={[styles.dimLabel, { color: t.ink }]}>Months saved (from Cash &amp; Bank)</Text>
            <Text style={[styles.dimLabel, { color: t.ink }]}>{Math.round(fund.months * 10) / 10}</Text>
          </View>
        ) : (
          <Field label="Months saved">
            <NumberInput value={health.emergency_fund_months} onChange={(n) => set({ emergency_fund_months: n })} placeholder="e.g. 3" />
          </Field>
        )}
        {need > 0 && (
          <View style={styles.info}>
            <Info size={13} color={t.inkFaint} style={styles.infoIcon} />
            <Text style={[styles.small, styles.flex, { color: t.inkFaint }]}>
              {derived ? `Cash & bank ${formatCompact(fund.cashAndBank)} ÷ ${formatCompact(need)}/month${health.monthly_expenses ? "" : " (6-month average)"}. ` : ""}
              You need {formatCompact(need * EMERGENCY_FUND_TARGET_MONTHS)} for {EMERGENCY_FUND_TARGET_MONTHS} months.
            </Text>
          </View>
        )}
      </Essential>

      <GlassButton label="Save Health Check" variant="primary" fullWidth loading={insert.isPending || update.isPending} onPress={save} />

      {actions.length > 0 && (
        <GlassCard padding={20}>
          <Text style={[styles.cardTitle, { color: t.ink }]}>Top actions to raise your score</Text>
          {actions.map((a) => bullet(a.key, <><Text style={{ color: t.ink, fontWeight: "500" }}>{a.label}:</Text> {a.action}</>))}
        </GlassCard>
      )}
      {advice.length > 0 && (
        <GlassCard padding={20}>
          <Text style={[styles.cardTitle, { color: t.ink }]}>Recommendations</Text>
          {advice.map((x) => bullet(x, x))}
        </GlassCard>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: "row", alignItems: "center", gap: 18 },
  gauge: { width: 112, height: 112 },
  rotated: { transform: [{ rotate: "-90deg" }] },
  gaugeText: { ...StyleSheet.absoluteFill as object, alignItems: "center", justifyContent: "center" },
  score: { fontSize: 30, letterSpacing: -0.8 },
  of: { fontSize: 10 },
  label: { fontSize: 11, letterSpacing: 0.9 },
  grade: { fontSize: 24, fontWeight: "600", letterSpacing: -0.4, marginVertical: 2 },
  small: { fontSize: 12, lineHeight: 17 },
  dims: { marginTop: 20, gap: 14 },
  dimHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  dimLabel: { fontSize: 14, fontWeight: "500" },
  dimScore: { fontSize: 13 },
  track: { height: 6, borderRadius: 3, overflow: "hidden", marginTop: 6, marginBottom: 5 },
  fill: { height: 6, borderRadius: 3 },
  essHead: { flexDirection: "row", alignItems: "center", gap: 14 },
  essTitle: { fontSize: 15, fontWeight: "600" },
  essBody: { marginTop: 14, gap: 12 },
  info: { flexDirection: "row", gap: 6 },
  infoIcon: { marginTop: 2 },
  cardTitle: { fontSize: 16, fontWeight: "600", marginBottom: 6 },
  bulletRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  bulletText: { flex: 1, fontSize: 14, lineHeight: 20 },
})
