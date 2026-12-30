// Assets list with full CRUD: tap a row to edit, FAB to add. Live data + totals
// come from the offline store.

import { useState } from "react"
import { View, StyleSheet, RefreshControl } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { Wallet, Upload } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Fab } from "@/components/ui/fab"
import { AssetForm } from "@/components/forms/asset-form"
import { ImportSheet } from "@/components/import/import-sheet"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { ASSET_CLASSES } from "@/lib/constants"
import type { Asset } from "@/lib/types"

const CLASS_LABEL = Object.fromEntries(ASSET_CLASSES.map((c) => [c.id, c.label]))

export default function AssetsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Asset | null>(null)
  const [importOpen, setImportOpen] = useState(false)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "current_value", ascending: false },
  })

  const total = assets.reduce((sum, a) => sum + (Number(a.current_value) || 0), 0)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (a: Asset) => {
    setEditing(a)
    setFormOpen(true)
  }

  return (
    <>
      <Screen
        title="Assets"
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        <GlassCard elevated>
          <View style={styles.totalHeader}>
            <Text style={[styles.totalLabel, { color: t.inkMuted }]}>Total Assets</Text>
            <Pressable
              onPress={() => setImportOpen(true)}
              style={[styles.importPill, { backgroundColor: t.glass, borderColor: t.border }]}
              hitSlop={6}
            >
              <Upload size={14} color={t.ink} />
              <Text style={[styles.importText, { color: t.ink }]}>Import</Text>
            </Pressable>
          </View>
          <Text style={[styles.totalValue, { color: t.ink }]}>{formatCompact(total)}</Text>
        </GlassCard>

        {assets.length === 0 ? (
          <EmptyState icon={Wallet} title="No assets yet" subtitle="Add your investments, property, and savings to track them here." />
        ) : (
          assets.map((a) => (
            <Pressable key={a.id} onPress={() => openEdit(a)}>
              <GlassCard padding={16}>
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{a.name}</Text>
                    <Text style={[styles.meta, { color: t.inkMuted }]}>{CLASS_LABEL[a.asset_class] ?? a.asset_class}</Text>
                  </View>
                  <Text style={[styles.value, { color: t.ink }]}>{formatCompact(Number(a.current_value) || 0)}</Text>
                </View>
              </GlassCard>
            </Pressable>
          ))
        )}
      </Screen>
      <Fab onPress={openAdd} />
      {formOpen && (
        <AssetForm
          key={editing?.id ?? "new"}
          visible={formOpen}
          editing={editing}
          onClose={() => setFormOpen(false)}
        />
      )}
      {importOpen && <ImportSheet visible={importOpen} onClose={() => setImportOpen(false)} />}
    </>
  )
}

const styles = StyleSheet.create({
  totalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  totalLabel: { fontSize: 13, fontWeight: "500" },
  importPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  importText: { fontSize: 12, fontWeight: "600" },
  totalValue: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 15, fontWeight: "700" },
})
