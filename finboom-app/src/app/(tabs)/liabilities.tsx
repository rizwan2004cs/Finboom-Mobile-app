// Liabilities list with full CRUD: tap a row to edit, FAB to add.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { CreditCard } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Fab } from "@/components/ui/fab"
import { LiabilityForm } from "@/components/forms/liability-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { LIABILITY_TYPES } from "@/lib/constants"
import type { Liability } from "@/lib/types"

const TYPE_LABEL = Object.fromEntries(LIABILITY_TYPES.map((l) => [l.id, l.label]))

export default function LiabilitiesScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Liability | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: liabilities = [] } = useOfflineQuery<Liability>("liabilities", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "outstanding_amount", ascending: false },
  })

  const total = liabilities.reduce((sum, l) => sum + (Number(l.outstanding_amount) || 0), 0)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (l: Liability) => {
    setEditing(l)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Liabilities"
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        <GlassCard elevated>
          <Text style={[styles.totalLabel, { color: t.inkMuted }]}>Total Owed</Text>
          <Text style={[styles.totalValue, { color: t.negative }]}>{formatCompact(total)}</Text>
        </GlassCard>

        {liabilities.length === 0 ? (
          <EmptyState icon={CreditCard} title="No liabilities" subtitle="Track loans, mortgages, and credit balances here." />
        ) : (
          liabilities.map((l) => {
            const progress = Number(l.original_amount) > 0
              ? ((Number(l.original_amount) - Number(l.outstanding_amount)) / Number(l.original_amount)) * 100
              : 0
            return (
              <Pressable key={l.id} onPress={() => openEdit(l)}>
                <GlassCard padding={16}>
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{l.name}</Text>
                      <Text style={[styles.meta, { color: t.inkMuted }]}>
                        {TYPE_LABEL[l.liability_type] ?? l.liability_type}
                        {l.interest_rate ? ` · ${Number(l.interest_rate)}% p.a.` : ""}
                      </Text>
                    </View>
                    <Text style={[styles.value, { color: t.negative }]}>{formatCompact(Number(l.outstanding_amount) || 0)}</Text>
                  </View>
                  {progress > 0 && (
                    <View style={[styles.track, { backgroundColor: t.glass }]}>
                      <View style={[styles.fill, { width: `${Math.min(100, progress)}%`, backgroundColor: t.positive }]} />
                    </View>
                  )}
                </GlassCard>
              </Pressable>
            )
          })
        )}
      </Screen>
      <Fab onPress={openAdd} />
      {formOpen && (
        <LiabilityForm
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
  totalLabel: { fontSize: 13, fontWeight: "500" },
  totalValue: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 15, fontWeight: "700" },
  track: { height: 6, borderRadius: 3, overflow: "hidden", marginTop: 12 },
  fill: { height: 6, borderRadius: 3 },
})
