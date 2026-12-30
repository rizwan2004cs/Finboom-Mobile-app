// Wealth Health check: an editable questionnaire (insurance, emergency fund,
// expenses) plus a live 0-100 Wealth Check score and per-pillar breakdown,
// computed by the ported computeWealthCheck engine. Mirrors the web health page.

import { useEffect, useMemo, useState } from "react"
import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { useRouter } from "expo-router"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { GlassButton } from "@/components/ui/glass-button"
import { Field, TextField, Toggle } from "@/components/ui/field"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation } from "@/hooks/use-offline-mutation"
import { computeWealthCheck, type DimStatus } from "@/lib/finance/wealth-check"
import { formatINR } from "@/lib/finance/format"
import type { HealthCheck, Asset, Liability, Goal, Transaction } from "@/lib/types"

type HealthRow = HealthCheck & { id?: string }

export default function HealthScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()

  const [health, setHealth] = useState<HealthRow>({
    has_term_insurance: false,
    term_insurance_cover: 0,
    has_health_insurance: false,
    health_insurance_cover: 0,
    emergency_fund_months: 0,
    monthly_expenses: 0,
  })

  const pf = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: txData = [] } = useOfflineQuery<Transaction>("transactions", user?.id, { filters: pf, enabled: !!activeProfile })
  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, { filters: pf, enabled: !!activeProfile })
  const { data: liabilities = [] } = useOfflineQuery<Liability>("liabilities", user?.id, { filters: pf, enabled: !!activeProfile })
  const { data: goals = [] } = useOfflineQuery<Goal>("goals", user?.id, { filters: pf, enabled: !!activeProfile })
  const { data: healthRows = [] } = useOfflineQuery<HealthCheck & { id: string }>("health_checks", user?.id, { filters: pf, enabled: !!activeProfile })
  const healthData = healthRows[0]

  const insertHealth = useInsertMutation<HealthCheck & { id: string }>("health_checks", {
    successMessage: "Health check saved",
    errorMessage: "Couldn't save your health check. Please try again.",
  })
  const updateHealth = useUpdateMutation<HealthCheck & { id: string }>("health_checks", {
    successMessage: "Health check saved",
    errorMessage: "Couldn't save your health check. Please try again.",
  })
  const saving = insertHealth.isPending || updateHealth.isPending

  useEffect(() => {
    if (healthData) setHealth(healthData)
  }, [healthData])

  const monthlyIncome = useMemo(() => {
    const now = new Date()
    const windowStart = new Date(now.getFullYear(), now.getMonth() - 5, 1)
    const incomes = txData.filter((tx) => tx.type === "income" && new Date(tx.date) >= windowStart)
    if (incomes.length === 0) return 0
    const total = incomes.reduce((sum, tx) => sum + Number(tx.amount), 0)
    const months = new Set(incomes.map((tx) => tx.date.slice(0, 7)))
    return months.size > 0 ? total / months.size : 0
  }, [txData])

  const wealthCheck = useMemo(
    () => computeWealthCheck({ assets, liabilities, transactions: txData, goals, health, monthlyIncome }),
    [assets, liabilities, txData, goals, health, monthlyIncome]
  )

  const statusColor = (s: DimStatus) =>
    s === "strong" ? t.positive : s === "fair" ? "#ff9f0a" : t.negative

  const setField = <K extends keyof HealthRow>(key: K, value: HealthRow[K]) =>
    setHealth((prev) => ({ ...prev, [key]: value }))

  const saveHealth = async () => {
    if (!user || !activeProfile) return
    const payload = {
      user_id: user.id,
      profile_id: activeProfile.id,
      has_term_insurance: health.has_term_insurance,
      term_insurance_cover: health.term_insurance_cover,
      has_health_insurance: health.has_health_insurance,
      health_insurance_cover: health.health_insurance_cover,
      emergency_fund_months: health.emergency_fund_months,
      monthly_expenses: health.monthly_expenses,
      updated_at: new Date().toISOString(),
    }
    if (health.id) {
      await updateHealth.mutateAsync({ id: health.id, data: payload })
    } else {
      const res = await insertHealth.mutateAsync(payload)
      if (res?.data?.id) setHealth((prev) => ({ ...prev, id: res.data!.id }))
    }
  }

  return (
    <Screen title="Wealth Health" onBack={() => router.back()}>
      {/* Score hero */}
      <GlassCard elevated>
        <Text style={[styles.scoreLabel, { color: t.inkMuted }]}>Wealth Check Score</Text>
        <View style={styles.scoreRow}>
          <Text style={[styles.score, { color: t.ink }]}>{wealthCheck.score}</Text>
          <Text style={[styles.scoreMax, { color: t.inkFaint }]}>/100</Text>
        </View>
        <Text style={[styles.grade, { color: statusColor(wealthCheck.score >= 75 ? "strong" : wealthCheck.score >= 45 ? "fair" : "weak") }]}>
          {wealthCheck.grade}
        </Text>
      </GlassCard>

      {/* Pillar breakdown */}
      {wealthCheck.dimensions.map((d) => (
        <GlassCard key={d.key} padding={16}>
          <View style={styles.dimHead}>
            <View style={styles.dimLeft}>
              <View style={[styles.dot, { backgroundColor: statusColor(d.status) }]} />
              <Text style={[styles.dimLabel, { color: t.ink }]}>{d.label}</Text>
            </View>
            <Text style={[styles.dimScore, { color: statusColor(d.status) }]}>{d.score}</Text>
          </View>
          <Text style={[styles.dimDetail, { color: t.inkMuted }]}>{d.detail}</Text>
          {d.action && <Text style={[styles.dimAction, { color: t.inkFaint }]}>→ {d.action}</Text>}
        </GlassCard>
      ))}

      {/* Editable questionnaire */}
      <Text style={[styles.sectionTitle, { color: t.ink }]}>Your details</Text>
      <GlassCard>
        <Toggle
          label="Term Insurance"
          description="Life cover for your dependents"
          value={health.has_term_insurance}
          onValueChange={(v) => setField("has_term_insurance", v)}
        />
        {health.has_term_insurance && (
          <>
            <View style={styles.gap} />
            <Field label="Term Cover (₹)">
              <TextField
                value={health.term_insurance_cover ? String(health.term_insurance_cover) : ""}
                onChangeText={(v) => setField("term_insurance_cover", Number(v) || 0)}
                keyboardType="decimal-pad"
              />
            </Field>
          </>
        )}
        <View style={styles.gap} />
        <Toggle
          label="Health Insurance"
          description="Medical cover for your family"
          value={health.has_health_insurance}
          onValueChange={(v) => setField("has_health_insurance", v)}
        />
        {health.has_health_insurance && (
          <>
            <View style={styles.gap} />
            <Field label="Health Cover (₹)">
              <TextField
                value={health.health_insurance_cover ? String(health.health_insurance_cover) : ""}
                onChangeText={(v) => setField("health_insurance_cover", Number(v) || 0)}
                keyboardType="decimal-pad"
              />
            </Field>
          </>
        )}
        <View style={styles.gap} />
        <Field label="Emergency Fund (months of expenses)">
          <TextField
            value={health.emergency_fund_months ? String(health.emergency_fund_months) : ""}
            onChangeText={(v) => setField("emergency_fund_months", Number(v) || 0)}
            keyboardType="decimal-pad"
          />
        </Field>
        <View style={styles.gap} />
        <Field label="Monthly Expenses (₹)">
          <TextField
            value={health.monthly_expenses ? String(health.monthly_expenses) : ""}
            onChangeText={(v) => setField("monthly_expenses", Number(v) || 0)}
            keyboardType="decimal-pad"
          />
        </Field>
      </GlassCard>

      <Text style={[styles.note, { color: t.inkFaint }]}>
        Estimated monthly income (last 6 months): {formatINR(Math.round(monthlyIncome))}
      </Text>

      <GlassButton label="Save Health Check" variant="primary" fullWidth loading={saving} onPress={saveHealth} />
      <View style={styles.bottomGap} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  scoreLabel: { fontSize: 13, fontWeight: "500" },
  scoreRow: { flexDirection: "row", alignItems: "flex-end", gap: 4, marginTop: 2 },
  score: { fontSize: 48, fontWeight: "800", letterSpacing: -1.5 },
  scoreMax: { fontSize: 18, fontWeight: "600", marginBottom: 8 },
  grade: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  dimHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dimLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  dimLabel: { fontSize: 15, fontWeight: "600" },
  dimScore: { fontSize: 15, fontWeight: "800" },
  dimDetail: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  dimAction: { fontSize: 12, marginTop: 4, lineHeight: 17 },
  sectionTitle: { fontSize: 17, fontWeight: "700", marginTop: 8 },
  gap: { height: 14 },
  note: { fontSize: 12, textAlign: "center" },
  bottomGap: { height: 8 },
})
