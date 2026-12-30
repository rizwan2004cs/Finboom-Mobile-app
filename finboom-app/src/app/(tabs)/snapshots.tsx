// Net-worth snapshots history. The FAB captures today's snapshot from current
// assets/liabilities (refreshing today's if it exists); tap a row to delete.

import { useState } from "react"
import { View, StyleSheet, RefreshControl, Alert } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Plus, Camera } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { useToast } from "@/components/toast"
import { fetchTable, insertRow, updateRow } from "@/lib/offline"
import { useQueryClient } from "@tanstack/react-query"
import { computeNetWorth, NET_WORTH_SNAPSHOT_META } from "@/lib/finance/net-worth"
import { buildSnapshotBreakdown } from "@/lib/finance/monthly-cashflow"
import type { Account, Asset, Liability, Sip, SipPayment, Snapshot, Transaction } from "@/lib/types"

export default function SnapshotsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const toast = useToast()
  const qc = useQueryClient()
  const del = useDeleteMutation("snapshots", { successMessage: "Snapshot deleted" })
  const [taking, setTaking] = useState(false)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: snapshots = [] } = useOfflineQuery<Snapshot>("snapshots", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "snapshot_date", ascending: false },
  })

  const takeSnapshot = async () => {
    if (!user || !activeProfile || taking) return
    setTaking(true)
    try {
      // Read fresh, complete rows: a query still loading would look like zero and save a wrong net worth.
      const mine = <T extends { profile_id?: string | null }>(rows: T[]) => rows.filter((r) => r.profile_id === activeProfile.id)
      const [assets, liabilities, accounts, transactions, sips, sipPayments] = await Promise.all([
        fetchTable<Asset>("assets", user.id).then(mine),
        fetchTable<Liability>("liabilities", user.id).then(mine),
        fetchTable<Account>("accounts", user.id).then(mine),
        fetchTable<Transaction>("transactions", user.id).then(mine),
        fetchTable<Sip>("sips", user.id).then(mine),
        fetchTable<SipPayment>("sip_payments", user.id),
      ])
      // The same formula and extra fields as the website: both apps share this history.
      const wealth = computeNetWorth({ assets, liabilities, accounts, transactions })
      const breakdown = {
        ...buildSnapshotBreakdown(assets, transactions, sips, new Date(), sipPayments),
        [NET_WORTH_SNAPSHOT_META.cashAndBank]: wealth.cashAndBank,
        [NET_WORTH_SNAPSHOT_META.cardDues]: wealth.cardDues,
      }
      const now = new Date()
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
      const payload = {
        total_assets: wealth.totalAssets,
        total_liabilities: wealth.totalLiabilities,
        net_worth: wealth.netWorth,
        asset_breakdown: breakdown,
        currency: "INR",
        snapshot_date: todayStr,
      }
      const existingToday = snapshots.find((s) => s.snapshot_date === todayStr)
      if (existingToday) {
        const { error } = await updateRow("snapshots", existingToday.id, payload)
        if (!error) toast.success("Today's snapshot updated")
      } else {
        const { error } = await insertRow("snapshots", { user_id: user.id, profile_id: activeProfile.id, ...payload })
        if (!error) toast.success("Snapshot captured")
      }
      qc.invalidateQueries({ queryKey: ["snapshots"] })
    } finally {
      setTaking(false)
    }
  }

  const confirmDelete = (s: Snapshot) => {
    Alert.alert("Delete snapshot", `Remove the snapshot from ${s.snapshot_date}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(s.id) },
    ])
  }

  return (
    <>
      <Screen
        title="Snapshots"
        onBack={() => router.back()}
        subtitle="Your net worth over time"
        right={<HeadingButton Icon={Plus} label="Take snapshot" primary onPress={takeSnapshot} />}
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {snapshots.length === 0 ? (
          <EmptyState icon={Camera} title="No snapshots" subtitle="Capture your net worth over time to watch it grow." />
        ) : (
          snapshots.map((s) => (
            <Pressable key={s.id} onLongPress={() => confirmDelete(s)}>
              <GlassCard padding={16}>
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.name, { color: t.ink }]}>{new Date(`${s.snapshot_date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Text>
                    <Text style={[styles.meta, { color: t.inkMuted }]}>
                      A {formatCompact(s.total_assets)} · L {formatCompact(s.total_liabilities)}
                    </Text>
                  </View>
                  <Text style={[styles.value, { color: t.ink }]}>{formatCompact(s.net_worth)}</Text>
                </View>
              </GlassCard>
            </Pressable>
          ))
        )}
        {snapshots.length > 0 && (
          <Text style={[styles.hint, { color: t.inkFaint }]}>Long-press a snapshot to delete it.</Text>
        )}
      </Screen>
    </>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 15, fontWeight: "700" },
  hint: { fontSize: 12, textAlign: "center", marginTop: 4 },
})
