// Budget, laid out like the website: month stepper, spent-vs-planned summary, auto-suggest and copy last
// month, then a card per category with the closest to its limit first.

import { goBack } from "@/lib/go-back"
import { useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { ChevronLeft, ChevronRight, Copy, PiggyBank, Plus, Sparkles } from "lucide-react-native"
import { CategoryIcon } from "@/components/category-icon"
import { HeadingButton, Screen } from "@/components/screen"
import { BudgetForm } from "@/components/forms/budget-form"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { ItemCard } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { Progress } from "@/components/ui/progress"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation, useInsertMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { EXPENSE_CATEGORIES } from "@/lib/constants"
import { shiftMonth, spendByCategory, suggestBudgets } from "@/lib/finance/budgets"
import type { Budget, Transaction } from "@/lib/types"

const CATEGORY = new Map<string, { label: string; icon: string }>(EXPENSE_CATEGORIES.map((c) => [c.id, c]))

export default function BudgetScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const insert = useInsertMutation<Budget>("budgets")
  const del = useDeleteMutation("budgets", { successMessage: "Budget removed" })
  const today = todayLocalISO()
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(thisMonth)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<{ editing: Budget | null } | null>(null)

  const q = { filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined, enabled: !!activeProfile }
  const { data: all = [], isPending: allPending } = useOfflineQuery<Budget>("budgets", user?.id, q)
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, q)

  const [y, m] = month.split("-").map(Number)
  const monthLabel = new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
  const days = new Date(y, m, 0).getDate()
  const day = month === thisMonth ? Number(today.slice(8)) : month < thisMonth ? days : 0

  const spend = spendByCategory(transactions, month)
  const spentOn = (b: Budget) => spend[b.category] ?? 0
  const used = (b: Budget) => (Number(b.amount) > 0 ? (spentOn(b) / Number(b.amount)) * 100 : 0)
  const budgets = all.filter((b) => b.month === month).sort((a, b) => used(b) - used(a))
  const planned = budgets.reduce((s, b) => s + Number(b.amount), 0)
  const spent = budgets.reduce((s, b) => s + spentOn(b), 0)
  const pct = planned > 0 ? (spent / planned) * 100 : 0

  const addMissing = async (rows: { category: string; amount: number }[], none: string) => {
    if (!user || !activeProfile || busy) return
    const have = new Set(budgets.map((b) => b.category))
    const missing = rows.filter((r) => !have.has(r.category))
    if (!missing.length) return toast.error(none)
    setBusy(true)
    try {
      for (const r of missing) await insert.mutateAsync({ user_id: user.id, profile_id: activeProfile.id, month, category: r.category, amount: r.amount })
      toast.success(`${missing.length} budget${missing.length === 1 ? "" : "s"} added`)
    } finally {
      setBusy(false)
    }
  }
  const confirmDelete = (b: Budget) =>
    Alert.alert("Delete this budget?", CATEGORY.get(b.category)?.label ?? b.category, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(b.id) },
    ])

  return (
    <>
      <Screen
        loading={allPending || transactionsPending} skeleton="goals"
        title="Budget"
        subtitle="Plan your monthly spending"
        onBack={goBack}
        right={<HeadingButton Icon={Plus} label="Add budget" primary onPress={() => setForm({ editing: null })} />}
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <View style={styles.months}>
          <Pressable onPress={() => setMonth(shiftMonth(month, -1))} style={styles.arrow} accessibilityRole="button" accessibilityLabel="Previous month">
            <ChevronLeft size={20} color={t.ink} />
          </Pressable>
          <Text style={[styles.month, { color: t.ink }]}>{monthLabel}</Text>
          <Pressable onPress={() => setMonth(shiftMonth(month, 1))} style={styles.arrow} accessibilityRole="button" accessibilityLabel="Next month">
            <ChevronRight size={20} color={t.ink} />
          </Pressable>
        </View>

        {budgets.length > 0 ? (
          <GlassCard padding={18}>
            <View style={styles.between}>
              <Text style={[styles.body, { color: t.inkFaint }]}>Spent this month</Text>
              <Text style={[styles.small, { color: t.inkFaint }]}>Day {day} of {days}</Text>
            </View>
            <Text style={[styles.total, { color: t.ink }]}>
              {formatCompact(spent)} <Text style={[styles.body, { color: t.inkFaint }]}>of {formatCompact(planned)} planned</Text>
            </Text>
            <Progress pct={pct} height={8} color={pct > 90 ? t.negative : pct > 70 ? t.accent : t.ink} />
            <Text style={[styles.small, styles.gap, { color: spent > planned ? t.negative : t.inkFaint }]}>
              {spent > planned ? `${formatCompact(spent - planned)} over budget` : `${formatCompact(planned - spent)} remaining`}
            </Text>
          </GlassCard>
        ) : (
          <EmptyState icon={PiggyBank} title={`No budget for ${monthLabel}`} subtitle="Set spending limits per category to track where your money goes." />
        )}

        <View style={styles.quick}>
          <GlassButton
            label="Auto-suggest"
            icon={<Sparkles size={15} color={t.ink} />}
            disabled={busy}
            style={styles.flex}
            onPress={() => addMissing(suggestBudgets(transactions, month), "No spending history to suggest from.")}
          />
          <GlassButton
            label="Copy last month"
            icon={<Copy size={15} color={t.ink} />}
            disabled={busy}
            style={styles.flex}
            onPress={() => {
              const last = all.filter((b) => b.month === shiftMonth(month, -1))
              addMissing(last, last.length ? "Last month's budgets are already here." : "No budget found for the previous month.")
            }}
          />
        </View>

        {budgets.map((b) => {
          const limit = Number(b.amount) || 0
          const s = spentOn(b)
          const p = used(b)
          const over = s > limit
          const cat = CATEGORY.get(b.category)
          return (
            <ItemCard
              key={b.id}
              icon={<CategoryIcon name={cat?.icon} color={t.ink} />}
              title={cat?.label ?? b.category}
              details={[{ text: `${p.toFixed(0)}% used` }]}
              value={over ? `${formatCompact(s - limit)} over` : `${formatCompact(limit - s)} left`}
              valueColor={over ? t.negative : t.ink}
              subValue={`${formatCompact(s)} / ${formatCompact(limit)}`}
              onEdit={() => setForm({ editing: b })}
              onDelete={() => confirmDelete(b)}
            >
              <View style={styles.gap}><Progress pct={p} color={over ? t.negative : p > 70 ? t.accent : t.ink} /></View>
            </ItemCard>
          )
        })}
      </Screen>
      {form && (
        <BudgetForm
          key={form.editing?.id ?? "new"}
          visible
          editing={form.editing}
          month={month}
          taken={budgets.map((b) => b.category)}
          onClose={() => setForm(null)}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  months: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  month: { fontSize: 14, fontWeight: "600", minWidth: 140, textAlign: "center" },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  total: { fontSize: 19, fontWeight: "700", marginTop: 2, marginBottom: 12 },
  body: { fontSize: 14, fontWeight: "400" },
  small: { fontSize: 12, lineHeight: 17 },
  gap: { marginTop: 10 },
  quick: { flexDirection: "row", gap: 10 },
})
