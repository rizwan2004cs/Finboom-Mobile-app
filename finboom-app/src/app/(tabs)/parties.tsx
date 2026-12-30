// Parties (money lent/borrowed) with net balance per person. FAB opens the party
// transaction sheet; tapping a party preselects them in a new entry.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Plus, HandCoins } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { PartyTransactionForm } from "@/components/forms/party-transaction-form"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import type { Party, PartyTransaction } from "@/lib/types"

// Net = what they owe you. lent/paid_back increase it; received_back/borrowed
// decrease it.
function netForParty(txns: PartyTransaction[]): number {
  return txns.reduce((sum, tx) => {
    const amt = Number(tx.amount) || 0
    if (tx.type === "lent" || tx.type === "paid_back") return sum + amt
    return sum - amt
  }, 0)
}

export default function PartiesScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [preselected, setPreselected] = useState<string | undefined>(undefined)

  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id, {})
  const { data: txns = [] } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id, {})

  const openAdd = (partyId?: string) => {
    setPreselected(partyId)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Parties"
        onBack={() => router.back()}
        subtitle="Money lent and borrowed"
        right={<HeadingButton Icon={Plus} label="Add entry" primary onPress={() => openAdd(undefined)} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {parties.length === 0 ? (
          <EmptyState icon={HandCoins} title="No parties" subtitle="Track money you've lent to or borrowed from people." />
        ) : (
          parties.map((p) => {
            const net = netForParty(txns.filter((tx) => tx.party_id === p.id))
            const owesYou = net >= 0
            return (
              <Pressable key={p.id} onPress={() => openAdd(p.id)}>
                <GlassCard padding={16}>
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.name, { color: t.ink }]}>{p.name}</Text>
                      <Text style={[styles.meta, { color: t.inkMuted }]}>
                        {net === 0 ? "Settled" : owesYou ? "Owes you" : "You owe"}
                      </Text>
                    </View>
                    <Text style={[styles.value, { color: net === 0 ? t.inkMuted : t.ink }]}>
                      {formatCompact(Math.abs(net))}
                    </Text>
                  </View>
                </GlassCard>
              </Pressable>
            )
          })
        )}
      </Screen>
      {formOpen && (
        <PartyTransactionForm
          key={preselected ?? "new"}
          visible={formOpen}
          preselectedPartyId={preselected}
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
