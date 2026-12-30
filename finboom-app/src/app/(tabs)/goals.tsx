// Goals, laid out like the website: date and years left, funded progress, and what to save each month to
// reach the inflation-adjusted target.

import { goBack } from "@/lib/go-back"
import { useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { Calendar, Pencil, Plus, Target, Trash2, TrendingUp } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GoalForm } from "@/components/forms/goal-form"
import { EmptyState } from "@/components/ui/empty-state"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Progress } from "@/components/ui/progress"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { goalFundedAmount, goalProgressPct } from "@/lib/finance/goals"
import type { Asset, Goal } from "@/lib/types"

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000

export default function GoalsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const del = useDeleteMutation("goals", { successMessage: "Goal deleted" })
  const [form, setForm] = useState<{ editing: Goal | null } | null>(null)

  const q = { filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined, enabled: !!activeProfile }
  const { data: goals = [], isPending: goalsPending } = useOfflineQuery<Goal>("goals", user?.id, { ...q, order: { column: "target_date", ascending: true } })
  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, q)

  const confirmDelete = (g: Goal) =>
    Alert.alert("Delete this goal?", g.name, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(g.id) },
    ])

  return (
    <>
      <Screen
        loading={goalsPending} skeleton="goals"
        title="Goals"
        subtitle="Track your financial goals"
        onBack={goBack}
        right={<HeadingButton Icon={Plus} label="Add goal" primary onPress={() => setForm({ editing: null })} />}
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        {goals.length === 0 ? (
          <EmptyState icon={Target} title="No goals set" subtitle="Set goals like retirement, education, or dream home." />
        ) : (
          goals.map((g) => {
            const target = Number(g.target_amount) || 0
            const funded = goalFundedAmount(g, assets)
            const pct = Math.min(100, goalProgressPct(g, assets))
            const date = new Date(`${g.target_date}T00:00:00`)
            const years = Math.max(0, (date.getTime() - Date.now()) / YEAR_MS) || 0
            const inflation = Number(g.inflation_rate) || 0
            const adjusted = target * Math.pow(1 + inflation / 100, years)
            const remaining = Math.max(0, adjusted - funded)
            // Inside the last month the whole remainder is due, not a multiple of it.
            const monthly = remaining / Math.max(1, years * 12)
            return (
              <GlassCard key={g.id} padding={18}>
                <View style={styles.head}>
                  <Target size={20} color={t.ink} strokeWidth={1.6} />
                  <View style={styles.flex}>
                    <Text style={[styles.name, { color: t.ink }]} numberOfLines={2}>{g.name}</Text>
                    <View style={styles.inline}>
                      <Calendar size={12} color={t.inkFaint} strokeWidth={1.7} />
                      <Text style={[styles.small, { color: t.inkFaint }]}>
                        {date.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}{years > 0 ? ` (${years.toFixed(1)} yrs left)` : ""}
                      </Text>
                    </View>
                  </View>
                  <Pressable onPress={() => setForm({ editing: g })} hitSlop={8} style={styles.action} accessibilityRole="button" accessibilityLabel={`Edit ${g.name}`}>
                    <Pencil size={15} color={t.inkFaint} strokeWidth={1.7} />
                  </Pressable>
                  <Pressable onPress={() => confirmDelete(g)} hitSlop={8} style={styles.action} accessibilityRole="button" accessibilityLabel={`Delete ${g.name}`}>
                    <Trash2 size={15} color={t.inkFaint} strokeWidth={1.7} />
                  </Pressable>
                </View>
                <View style={styles.between}>
                  <Text style={[styles.body, { color: t.inkFaint }]}>{formatCompact(funded)} of {formatCompact(target)}</Text>
                  <Text style={[styles.body, styles.medium, { color: t.ink }]}>{pct.toFixed(0)}%</Text>
                </View>
                <Progress pct={pct} height={8} />
                <View style={[styles.between, styles.foot]}>
                  <View style={styles.inline}>
                    <TrendingUp size={12} color={t.inkFaint} strokeWidth={1.7} />
                    <Text style={[styles.small, { color: t.inkFaint }]}>{formatCompact(Math.round(monthly))}/mo needed</Text>
                  </View>
                  {inflation > 0 && <Text style={[styles.small, { color: t.inkFaint }]}>Inflation-adj: {formatCompact(Math.round(adjusted))}</Text>}
                </View>
              </GlassCard>
            )
          })
        )}
      </Screen>
      {form && <GoalForm key={form.editing?.id ?? "new"} visible editing={form.editing} onClose={() => setForm(null)} />}
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  name: { fontSize: 15, fontWeight: "600" },
  inline: { flexDirection: "row", alignItems: "center", gap: 5 },
  action: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 8 },
  foot: { marginTop: 9, marginBottom: 0, flexWrap: "wrap" },
  body: { fontSize: 14 },
  medium: { fontWeight: "500" },
  small: { fontSize: 12, lineHeight: 17 },
})
