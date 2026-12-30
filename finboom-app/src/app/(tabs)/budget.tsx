// Monthly budgets per category with spend comparison, tap to edit, FAB to add.

import { useMemo, useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Plus, PiggyBank } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { BudgetForm } from "@/components/forms/budget-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { EXPENSE_CATEGORIES } from "@/lib/constants"
import type { Budget, Transaction } from "@/lib/types"

const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, c.label]))

function currentMonthKey() {
  return new Date().toISOString().slice(0, 7)
}

export default function BudgetScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const month = currentMonthKey()

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: budgets = [] } = useOfflineQuery<Budget>("budgets", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
    limit: 500,
  })

  const spendByCategory = useMemo(() => {
    const map: Record<string, number> = {}
    for (const tx of transactions) {
      if (tx.type !== "expense") continue
      if (!tx.date?.startsWith(month)) continue
      map[tx.category] = (map[tx.category] || 0) + (Number(tx.amount) || 0)
    }
    return map
  }, [transactions, month])

  const monthBudgets = budgets.filter((b) => b.month === month)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (b: Budget) => {
    setEditing(b)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Budget"
        onBack={() => router.back()}
        subtitle="Plan your monthly spending"
        right={<HeadingButton Icon={Plus} label="Add budget" primary onPress={openAdd} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {monthBudgets.length === 0 ? (
          <EmptyState icon={PiggyBank} title="No budgets set" subtitle="Set monthly limits per category to stay on track." />
        ) : (
          monthBudgets.map((b) => {
            const limit = Number(b.amount) || 0
            const spent = spendByCategory[b.category] || 0
            const pct = limit > 0 ? (spent / limit) * 100 : 0
            const over = spent > limit
            return (
              <Pressable key={b.id} onPress={() => openEdit(b)}>
                <GlassCard padding={16}>
                  <View style={styles.row}>
                    <Text style={[styles.name, { color: t.ink }]}>{CATEGORY_LABEL[b.category] ?? b.category}</Text>
                    <Text style={[styles.value, { color: over ? t.negative : t.ink }]}>
                      {formatCompact(spent)} / {formatCompact(limit)}
                    </Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: t.glass }]}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.min(100, pct)}%`, backgroundColor: over ? t.negative : t.ink },
                      ]}
                    />
                  </View>
                </GlassCard>
              </Pressable>
            )
          })
        )}
      </Screen>
      {formOpen && (
        <BudgetForm
          key={editing?.id ?? "new"}
          visible={formOpen}
          editing={editing}
          onClose={() => setFormOpen(false)}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 10 },
  name: { fontSize: 15, fontWeight: "600", flex: 1 },
  value: { fontSize: 13, fontWeight: "700" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
})
