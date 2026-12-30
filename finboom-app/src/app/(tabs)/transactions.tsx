// Transactions ("Track") list with full CRUD: tap a row to edit, FAB to add.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { ArrowUpDown } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Fab } from "@/components/ui/fab"
import { TransactionForm } from "@/components/forms/transaction-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import type { Transaction } from "@/lib/types"

export default function TransactionsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "date", ascending: false },
    limit: 100,
  })

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (tx: Transaction) => {
    setEditing(tx)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Transactions"
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {transactions.length === 0 ? (
          <EmptyState icon={ArrowUpDown} title="No transactions" subtitle="Log income and expenses to see them here." />
        ) : (
          transactions.map((tx) => {
            const income = tx.type === "income"
            return (
              <Pressable key={tx.id} onPress={() => openEdit(tx)}>
                <GlassCard padding={16}>
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>
                        {tx.description || tx.category}
                      </Text>
                      <Text style={[styles.meta, { color: t.inkMuted }]}>
                        {tx.category} · {tx.date}
                      </Text>
                    </View>
                    <Text style={[styles.value, { color: income ? t.positive : t.ink }]}>
                      {income ? "+" : "-"}{formatCompact(Math.abs(Number(tx.amount) || 0))}
                    </Text>
                  </View>
                </GlassCard>
              </Pressable>
            )
          })
        )}
      </Screen>
      <Fab onPress={openAdd} />
      {formOpen && (
        <TransactionForm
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
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 15, fontWeight: "700" },
})
