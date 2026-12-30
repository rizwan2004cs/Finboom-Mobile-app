// SIPs list — recurring monthly investments. Tap to edit, FAB to add.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Plus, Repeat } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { SipForm } from "@/components/forms/sip-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import type { Sip } from "@/lib/types"

export default function SipsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Sip | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: sips = [] } = useOfflineQuery<Sip>("sips", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const monthlyTotal = sips
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (Number(s.amount) || 0), 0)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (s: Sip) => {
    setEditing(s)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="SIPs"
        onBack={() => router.back()}
        subtitle="Your monthly investments"
        right={<HeadingButton Icon={Plus} label="Add SIP" primary onPress={openAdd} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        <GlassCard elevated>
          <Text style={[styles.totalLabel, { color: t.inkMuted }]}>Monthly Commitment</Text>
          <Text style={[styles.totalValue, { color: t.ink }]}>{formatCompact(monthlyTotal)}</Text>
        </GlassCard>

        {sips.length === 0 ? (
          <EmptyState icon={Repeat} title="No SIPs" subtitle="Track your systematic investment plans and due dates." />
        ) : (
          sips.map((s) => (
            <Pressable key={s.id} onPress={() => openEdit(s)}>
              <GlassCard padding={16}>
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{s.name}</Text>
                    <Text style={[styles.meta, { color: t.inkMuted }]}>
                      Day {s.sip_day}{s.active ? "" : " · Paused"}
                    </Text>
                  </View>
                  <Text style={[styles.value, { color: t.ink }]}>{formatCompact(Number(s.amount) || 0)}</Text>
                </View>
              </GlassCard>
            </Pressable>
          ))
        )}
      </Screen>
      {formOpen && (
        <SipForm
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
})
