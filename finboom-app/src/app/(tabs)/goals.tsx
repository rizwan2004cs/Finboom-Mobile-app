// Goals list with funded progress (linked assets + saved amount), tap to edit,
// FAB to add.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Plus, Target } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { GoalForm } from "@/components/forms/goal-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { goalFundedAmount, goalProgressPct } from "@/lib/finance/goals"
import type { Goal, Asset } from "@/lib/types"

export default function GoalsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: goals = [] } = useOfflineQuery<Goal>("goals", user?.id, {
    filters,
    enabled: !!activeProfile,
  })
  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (g: Goal) => {
    setEditing(g)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Goals"
        onBack={() => router.back()}
        subtitle="Track what you are saving for"
        right={<HeadingButton Icon={Plus} label="Add goal" primary onPress={openAdd} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {goals.length === 0 ? (
          <EmptyState icon={Target} title="No goals yet" subtitle="Set savings goals and track progress towards them." />
        ) : (
          goals.map((g) => {
            const funded = goalFundedAmount(g, assets)
            const pct = goalProgressPct(g, assets)
            return (
              <Pressable key={g.id} onPress={() => openEdit(g)}>
                <GlassCard padding={16}>
                  <View style={styles.head}>
                    <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{g.name}</Text>
                    <Text style={[styles.pct, { color: t.inkMuted }]}>{pct.toFixed(0)}%</Text>
                  </View>
                  <View style={[styles.track, { backgroundColor: t.glass }]}>
                    <View
                      style={[styles.fill, { width: `${Math.min(100, pct)}%`, backgroundColor: t.ink }]}
                    />
                  </View>
                  <Text style={[styles.meta, { color: t.inkMuted }]}>
                    {formatCompact(funded)} of {formatCompact(g.target_amount)}
                  </Text>
                </GlassCard>
              </Pressable>
            )
          })
        )}
      </Screen>
      {formOpen && (
        <GoalForm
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
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
  name: { fontSize: 15, fontWeight: "600", flex: 1 },
  pct: { fontSize: 13, fontWeight: "600" },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  meta: { fontSize: 12, marginTop: 8 },
})
