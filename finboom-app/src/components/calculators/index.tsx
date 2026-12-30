// Interactive calculator widgets for the public /tools screens. Inputs compute
// results live using the pure functions in lib/finance/calculators. One widget
// per tool slug, selected by <CalculatorWidget slug=... />.

import { useMemo, useState } from "react"
import { View, StyleSheet } from "react-native"
import { DateField } from "@/components/ui/date-field"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { GlassCard } from "@/components/ui/glass-card"
import { Dropdown, Field, TextField, Segmented } from "@/components/ui/field"
import { useTheme } from "@/theme"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { formatINR, formatPct } from "@/lib/finance/format"
import {
  sipFutureValue,
  stepUpSipFutureValue,
  lumpsumFutureValue,
  fdMaturity,
  hraExemption,
  compareRegimes,
  xirr,
  type CashFlow,
  type GrowthResult,
} from "@/lib/finance/calculators"

function num(v: string, fallback = 0): number {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : fallback
}

function ResultRow({ label, value, accent }: { label: string; value: string; accent?: "positive" | "negative" }) {
  const t = useTheme()
  const color = accent === "positive" ? t.positive : accent === "negative" ? t.negative : t.ink
  return (
    <View style={styles.resultRow}>
      <Text style={[styles.resultLabel, { color: t.inkMuted }]}>{label}</Text>
      <Text style={[styles.resultValue, { color }]}>{value}</Text>
    </View>
  )
}

function GrowthResultCard({ title, result }: { title: string; result: GrowthResult }) {
  const t = useTheme()
  return (
    <GlassCard elevated>
      <Text style={[styles.heroLabel, { color: t.inkMuted }]}>{title}</Text>
      <Text style={[styles.hero, { color: t.ink }]}>{formatINR(result.futureValue)}</Text>
      <View style={styles.divider} />
      <ResultRow label="Total invested" value={formatINR(result.invested)} />
      <ResultRow label="Wealth gained" value={formatINR(result.gains)} accent="positive" />
    </GlassCard>
  )
}

function SipCalc({ stepUp }: { stepUp?: boolean }) {
  const [monthly, setMonthly] = useState("10000")
  const [rate, setRate] = useState("12")
  const [years, setYears] = useState("15")
  const [step, setStep] = useState("10")

  const result = useMemo(
    () =>
      stepUp
        ? stepUpSipFutureValue(num(monthly), num(rate), num(years), num(step))
        : sipFutureValue(num(monthly), num(rate), num(years)),
    [stepUp, monthly, rate, years, step]
  )

  return (
    <>
      <GlassCard>
        <Field label="Monthly Investment (₹)">
          <TextField value={monthly} onChangeText={setMonthly} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Expected Return (% p.a.)">
          <TextField value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Time Period (years)">
          <TextField value={years} onChangeText={setYears} keyboardType="decimal-pad" />
        </Field>
        {stepUp && (
          <>
            <View style={styles.gap} />
            <Field label="Annual Step-Up (%)">
              <TextField value={step} onChangeText={setStep} keyboardType="decimal-pad" />
            </Field>
          </>
        )}
      </GlassCard>
      <GrowthResultCard title="Future Value" result={result} />
    </>
  )
}

function LumpsumCalc() {
  const [principal, setPrincipal] = useState("500000")
  const [rate, setRate] = useState("12")
  const [years, setYears] = useState("10")
  const result = useMemo(() => lumpsumFutureValue(num(principal), num(rate), num(years)), [principal, rate, years])
  return (
    <>
      <GlassCard>
        <Field label="Investment Amount (₹)">
          <TextField value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Expected Return (% p.a.)">
          <TextField value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Time Period (years)">
          <TextField value={years} onChangeText={setYears} keyboardType="decimal-pad" />
        </Field>
      </GlassCard>
      <GrowthResultCard title="Future Value" result={result} />
    </>
  )
}

function FdCalc() {
  const t = useTheme()
  const [principal, setPrincipal] = useState("500000")
  const [rate, setRate] = useState("7")
  const [years, setYears] = useState("5")
  const [freq, setFreq] = useState<"1" | "2" | "4" | "12">("4")
  const result = useMemo(
    () => fdMaturity(num(principal), num(rate), num(years), parseInt(freq, 10)),
    [principal, rate, years, freq]
  )
  return (
    <>
      <GlassCard>
        <Field label="Deposit Amount (₹)">
          <TextField value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Interest Rate (% p.a.)">
          <TextField value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Tenure (years)">
          <TextField value={years} onChangeText={setYears} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Compounding">
          <Dropdown<"1" | "2" | "4" | "12">
            options={[
              { id: "4", label: "Quarterly" },
              { id: "12", label: "Monthly" },
              { id: "2", label: "Half-yearly" },
              { id: "1", label: "Yearly" },
            ]}
            value={freq}
            onChange={setFreq}
          />
        </Field>
      </GlassCard>
      <GlassCard elevated>
        <Text style={[styles.heroLabel, { color: t.inkMuted }]}>Maturity Value</Text>
        <Text style={[styles.hero, { color: t.ink }]}>{formatINR(result.futureValue)}</Text>
        <View style={styles.divider} />
        <ResultRow label="Principal" value={formatINR(result.invested)} />
        <ResultRow label="Interest earned" value={formatINR(result.gains)} accent="positive" />
      </GlassCard>
    </>
  )
}

function HraCalc() {
  const t = useTheme()
  const [basic, setBasic] = useState("600000")
  const [hra, setHra] = useState("300000")
  const [rent, setRent] = useState("240000")
  const [metro, setMetro] = useState<"metro" | "non">("metro")
  const result = useMemo(
    () => hraExemption(num(basic), num(hra), num(rent), metro === "metro"),
    [basic, hra, rent, metro]
  )
  return (
    <>
      <GlassCard>
        <Field label="Basic Salary (annual ₹)">
          <TextField value={basic} onChangeText={setBasic} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="HRA Received (annual ₹)">
          <TextField value={hra} onChangeText={setHra} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="Rent Paid (annual ₹)">
          <TextField value={rent} onChangeText={setRent} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Field label="City">
          <Segmented<"metro" | "non">
            options={[
              { value: "metro", label: "Metro (50%)" },
              { value: "non", label: "Non-Metro (40%)" },
            ]}
            value={metro}
            onChange={setMetro}
          />
        </Field>
      </GlassCard>
      <GlassCard elevated>
        <Text style={[styles.heroLabel, { color: t.inkMuted }]}>Tax-Free HRA</Text>
        <Text style={[styles.hero, { color: t.positive }]}>{formatINR(result.exempt)}</Text>
        <View style={styles.divider} />
        <ResultRow label="Taxable HRA" value={formatINR(result.taxable)} accent="negative" />
        <ResultRow label="Actual HRA" value={formatINR(result.components.actualHra)} />
        <ResultRow label="Rent − 10% basic" value={formatINR(result.components.rentMinus10)} />
        <ResultRow label={metro === "metro" ? "50% of basic" : "40% of basic"} value={formatINR(result.components.percentOfBasic)} />
      </GlassCard>
    </>
  )
}

function IncomeTaxCalc() {
  const t = useTheme()
  const [gross, setGross] = useState("1500000")
  const [cuts, setCuts] = useState({ c80: "150000", d80: "25000", nps: "50000", loan: "0", hra: "0", other: "0" })
  // The law caps 80C, NPS and home loan interest.
  const deductions = Math.min(num(cuts.c80), 150000) + num(cuts.d80) + Math.min(num(cuts.nps), 50000) + Math.min(num(cuts.loan), 200000) + num(cuts.hra) + num(cuts.other)
  const [salaried, setSalaried] = useState<"yes" | "no">("yes")
  const result = useMemo(
    () => compareRegimes(num(gross), deductions, salaried === "yes"),
    [gross, deductions, salaried]
  )
  const cheaperLabel =
    result.cheaper === "equal"
      ? "Both regimes are equal"
      : `${result.cheaper === "new" ? "New" : "Old"} regime is cheaper`
  return (
    <>
      <GlassCard>
        <Field label="Gross Annual Income (₹)">
          <TextField value={gross} onChangeText={setGross} keyboardType="decimal-pad" />
        </Field>
        <View style={styles.gap} />
        <Text style={[styles.hint, { color: t.inkMuted }]}>Old-regime deductions. The new regime ignores these.</Text>
        {([["c80", "80C, up to ₹1,50,000"], ["d80", "80D (health)"], ["nps", "NPS 80CCD(1B), up to ₹50,000"], ["loan", "Home loan interest, up to ₹2,00,000"], ["hra", "HRA exemption"], ["other", "Other"]] as const).map(([key, label]) => (
          <View key={key} style={styles.gapTop}>
            <Field label={label}>
              <TextField value={cuts[key]} onChangeText={(v) => setCuts((x) => ({ ...x, [key]: v }))} keyboardType="decimal-pad" />
            </Field>
          </View>
        ))}
        <View style={styles.gap} />
        <Field label="Salaried (standard deduction)">
          <Segmented<"yes" | "no">
            options={[
              { value: "yes", label: "Salaried" },
              { value: "no", label: "Other" },
            ]}
            value={salaried}
            onChange={setSalaried}
          />
        </Field>
      </GlassCard>
      <GlassCard elevated>
        <Text style={[styles.heroLabel, { color: t.inkMuted }]}>{cheaperLabel}</Text>
        <Text style={[styles.hero, { color: t.positive }]}>Save {formatINR(result.savings)}</Text>
        <View style={styles.divider} />
        <ResultRow label="New regime tax" value={formatINR(result.new.totalTax)} accent={result.cheaper === "new" ? "positive" : undefined} />
        <ResultRow label="Old regime tax" value={formatINR(result.old.totalTax)} accent={result.cheaper === "old" ? "positive" : undefined} />
      </GlassCard>
    </>
  )
}

function XirrCalc() {
  const t = useTheme()
  const today = todayLocalISO()
  const yearsAgo = (n: number) => todayLocalISO(new Date(new Date().setFullYear(new Date().getFullYear() - n)))
  const [rows, setRows] = useState<{ amount: string; date: string; kind: "invest" | "redeem" }[]>(() => [
    { amount: "100000", date: yearsAgo(3), kind: "invest" },
    { amount: "100000", date: yearsAgo(2), kind: "invest" },
    { amount: "100000", date: yearsAgo(1), kind: "invest" },
    { amount: "380000", date: today, kind: "redeem" },
  ])

  const { rate, invested, redeemed } = useMemo(() => {
    const flows: CashFlow[] = rows
      .filter((r) => num(r.amount) > 0)
      .map((r) => ({ amount: r.kind === "invest" ? -num(r.amount) : num(r.amount), date: new Date(r.date) }))
    const sum = (kind: string) => rows.filter((r) => r.kind === kind).reduce((x, r) => x + num(r.amount), 0)
    return { rate: xirr(flows), invested: sum("invest"), redeemed: sum("redeem") }
  }, [rows])

  const update = (i: number, key: "amount" | "date" | "kind", value: string) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)))
  const addRow = () => setRows((prev) => [...prev, { amount: "", date: today, kind: "invest" }])
  const removeRow = (i: number) => setRows((prev) => prev.filter((_, idx) => idx !== i))

  return (
    <>
      <GlassCard>
        <Text style={[styles.hint, { color: t.inkMuted }]}>
          Add each investment, and every withdrawal or the current value, with its date. Tap Invested to switch it to Received.
        </Text>
        {rows.map((r, i) => (
          <View key={i} style={styles.xirrRow}>
            <Pressable onPress={() => update(i, "kind", r.kind === "invest" ? "redeem" : "invest")} style={[styles.kind, { borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={`${r.kind === "invest" ? "Invested" : "Received"}. Tap to switch`}>
              <Text style={[styles.hint, { color: r.kind === "invest" ? t.negative : t.positive }]}>{r.kind === "invest" ? "Invested" : "Received"}</Text>
            </Pressable>
            <View style={styles.xirrAmount}>
              <TextField value={r.amount} onChangeText={(v) => update(i, "amount", v)} placeholder="Amount" keyboardType="decimal-pad" />
            </View>
            <View style={styles.xirrDate}>
              <DateField value={r.date} onChange={(v) => update(i, "date", v)} title="Cash flow date" style={styles.dateField} />
            </View>
            {rows.length > 2 && (
              <Pressable onPress={() => removeRow(i)} style={[styles.removeBtn, { borderColor: t.border }]}>
                <Text style={[styles.removeText, { color: t.negative }]}>×</Text>
              </Pressable>
            )}
          </View>
        ))}
        <Pressable onPress={addRow} style={[styles.addBtn, { borderColor: t.border }]}>
          <Text style={[styles.addText, { color: t.ink }]}>+ Add cash flow</Text>
        </Pressable>
      </GlassCard>
      <GlassCard elevated>
        <Text style={[styles.heroLabel, { color: t.inkMuted }]}>Annualised Return (XIRR)</Text>
        <Text style={[styles.hero, { color: rate === null ? t.inkMuted : rate >= 0 ? t.positive : t.negative }]}>
          {rate === null ? "—" : formatPct(rate * 100)}
        </Text>
        {rate === null && (
          <Text style={[styles.hint, { color: t.inkMuted }]}>
            Add at least one Invested and one Received amount.
          </Text>
        )}
        <View style={styles.divider} />
        <ResultRow label="Invested" value={formatINR(invested)} />
        <ResultRow label="Received" value={formatINR(redeemed)} />
        <ResultRow label="Gain" value={formatINR(redeemed - invested)} accent={redeemed >= invested ? "positive" : "negative"} />
      </GlassCard>
    </>
  )
}

export function CalculatorWidget({ slug }: { slug: string }) {
  switch (slug) {
    case "sip":
      return <SipCalc />
    case "step-up-sip":
      return <SipCalc stepUp />
    case "lumpsum":
      return <LumpsumCalc />
    case "fd":
      return <FdCalc />
    case "hra":
      return <HraCalc />
    case "income-tax":
      return <IncomeTaxCalc />
    case "xirr":
      return <XirrCalc />
    default:
      return null
  }
}

const styles = StyleSheet.create({
  kind: { minHeight: 48, paddingHorizontal: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, justifyContent: "center" },
  gapTop: { marginTop: 12 },
  gap: { height: 14 },
  hero: { fontSize: 30, fontWeight: "800", letterSpacing: -0.8, marginTop: 2 },
  heroLabel: { fontSize: 13, fontWeight: "500" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(128,128,128,0.25)", marginVertical: 12 },
  resultRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  resultLabel: { fontSize: 13 },
  resultValue: { fontSize: 15, fontWeight: "700" },
  hint: { fontSize: 12, lineHeight: 17, marginBottom: 4 },
  xirrRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  xirrAmount: { flex: 1.1 },
  dateField: { paddingHorizontal: 10 },
  xirrDate: { flex: 1.4 },
  removeBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  removeText: { fontSize: 20, fontWeight: "700", lineHeight: 22 },
  addBtn: { marginTop: 12, paddingVertical: 12, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: "center" },
  addText: { fontSize: 14, fontWeight: "600" },
})
