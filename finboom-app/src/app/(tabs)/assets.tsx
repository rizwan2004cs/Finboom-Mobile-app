// Assets, laid out like the website's page: heading with import and +, three summary cards, search, class
// chips (any combination), sort, then one card per holding.

import { useState } from "react"
import { Alert, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native"
import { ArrowDown, ArrowUp, Plus, Search, Upload, Wallet } from "lucide-react-native"
import { CategoryIcon } from "@/components/category-icon"
import { HeadingButton, Screen } from "@/components/screen"
import { PortfolioAnalytics } from "@/components/portfolio-analytics"
import { AssetForm } from "@/components/forms/asset-form"
import { ImportSheet } from "@/components/import/import-sheet"
import { EmptyState } from "@/components/ui/empty-state"
import { ItemCard, StatCard, StatRow } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { Select } from "@/components/ui/select"
import { Text } from "@/components/ui/text"
import { FONT, RADIUS, useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { ASSET_CLASSES } from "@/lib/constants"
import { countByClass, matchesClasses, toggleClass } from "@/lib/finance/asset-filter"
import { ASSET_SORT_OPTIONS, defaultSortDir, returnsPct, sortAssets, type AssetSortKey, type SortDir } from "@/lib/finance/sort-assets"
import { useQueryClient } from "@tanstack/react-query"
import { deleteRow } from "@/lib/offline"
import { GlassButton } from "@/components/ui/glass-button"
import type { Asset } from "@/lib/types"

export default function AssetsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Asset | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [query, setQuery] = useState("")
  const del = useDeleteMutation("assets", { successMessage: "Asset deleted" })
  const qc = useQueryClient()
  const [classes, setClasses] = useState<string[]>([])
  const [sortKey, setSortKey] = useState<AssetSortKey>("value")
  const [sortDir, setSortDir] = useState<SortDir>("desc")

  const filters = activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined
  const { data: assets = [], isPending: assetsPending } = useOfflineQuery<Asset>("assets", user?.id, { filters, enabled: !!activeProfile })

  const counts = countByClass(assets)
  const held = ASSET_CLASSES.filter((c) => counts[c.id])
  const shown = sortAssets(assets.filter((a) => matchesClasses(classes, a.asset_class) && a.name.toLowerCase().includes(query.trim().toLowerCase())), sortKey, sortDir)

  const totalValue = shown.reduce((s, a) => s + (Number(a.current_value) || 0), 0)
  const invested = shown.reduce((s, a) => s + (Number(a.invested_value) || 0), 0)
  const gainPct = invested > 0 ? ((totalValue - invested) / invested) * 100 : 0

  const confirmDelete = (a: Asset) =>
    Alert.alert("Delete this asset?", a.name, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(a.id) },
    ])

  // Offered only with exactly one class picked, so one tap can never wipe several.
  const only = classes.length === 1 ? ASSET_CLASSES.find((c) => c.id === classes[0]) : undefined
  const clearClass = () => {
    const rows = assets.filter((a) => a.asset_class === only?.id)
    Alert.alert(`Delete all ${rows.length} assets in "${only?.label}"?`, "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete all",
        style: "destructive",
        onPress: async () => {
          for (const a of rows) await deleteRow("assets", a.id)
          qc.invalidateQueries({ queryKey: ["assets"] })
        },
      },
    ])
  }

  return (
    <>
      <Screen
        loading={assetsPending} skeleton="stats"
        title="Assets"
        subtitle={`${assets.length} investment${assets.length === 1 ? "" : "s"} tracked`}
        right={
          <>
            <HeadingButton Icon={Upload} label="Import holdings" onPress={() => setImportOpen(true)} />
            <HeadingButton Icon={Plus} label="Add asset" primary onPress={() => { setEditing(null); setFormOpen(true) }} />
          </>
        }
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <StatRow>
          <StatCard label="Total value" value={formatCompact(totalValue)} />
          <StatCard label="Invested" value={formatCompact(invested)} />
          <StatCard label="Gain/Loss" value={`${gainPct >= 0 ? "+" : "−"}${Math.abs(gainPct).toFixed(1)}%`} />
        </StatRow>

        {assets.length > 0 && (
          <View style={styles.filters}>
            <View style={[styles.search, { backgroundColor: t.sunken }]}>
              <Search size={16} color={t.inkFaint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search assets..."
                placeholderTextColor={t.inkFaint}
                style={[styles.searchInput, { color: t.ink }]}
                returnKeyType="search"
              />
            </View>
            {held.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips}>
                {[{ id: "", label: "All", n: assets.length }, ...held.map((c) => ({ id: c.id as string, label: c.label as string, n: counts[c.id] }))].map((c) => {
                  const active = c.id ? classes.includes(c.id) : classes.length === 0
                  return (
                    <Pressable
                      key={c.id || "all"}
                      onPress={() => setClasses((prev) => (c.id ? toggleClass(prev, c.id) : []))}
                      style={[styles.chip, { backgroundColor: active ? t.ink : t.sunken }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, { color: active ? t.canvas : t.inkMuted }]}>{c.label} {c.n}</Text>
                    </Pressable>
                  )
                })}
              </ScrollView>
            )}
            <View style={styles.sortRow}>
              <Select
                title="Sort by"
                value={sortKey}
                options={ASSET_SORT_OPTIONS}
                onChange={(v) => { const k = v as AssetSortKey; setSortKey(k); setSortDir(defaultSortDir(k)) }}
                style={styles.flex}
              />
              <Pressable
                onPress={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                style={[styles.dir, { backgroundColor: t.sunken }]}
                accessibilityRole="button"
                accessibilityLabel={sortDir === "asc" ? "Ascending. Switch to descending" : "Descending. Switch to ascending"}
              >
                {sortDir === "asc" ? <ArrowUp size={17} color={t.ink} /> : <ArrowDown size={17} color={t.ink} />}
              </Pressable>
            </View>
            {only && !!counts[only.id] && <GlassButton label={`Clear all ${only.label}`} variant="destructive" onPress={clearClass} />}
          </View>
        )}

        {assets.length === 0 ? (
          <EmptyState icon={Wallet} title="No assets yet" subtitle="Add your first investment to get started" />
        ) : shown.length === 0 ? (
          <EmptyState icon={Search} title="No matches" subtitle="No holdings match this search and filter." />
        ) : (
          <View style={styles.list}>
            {assets.length >= 2 && !query && classes.length === 0 && <PortfolioAnalytics assets={assets} />}
            {shown.map((a) => {
              const cls = ASSET_CLASSES.find((c) => c.id === a.asset_class)
              const pct = returnsPct(a) ?? 0
              return (
                <ItemCard
                  key={a.id}
                  icon={<CategoryIcon name={cls?.icon} color={t.ink} />}
                  title={a.name}
                  details={[{ text: cls?.label ?? a.asset_class }]}
                  value={formatCompact(Number(a.current_value) || 0)}
                  subValue={`${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`}
                  onEdit={() => { setEditing(a); setFormOpen(true) }}
                  onDelete={() => confirmDelete(a)}
                />
              )
            })}
          </View>
        )}
      </Screen>
      {formOpen && <AssetForm key={editing?.id ?? "new"} visible={formOpen} editing={editing} onClose={() => setFormOpen(false)} />}
      {importOpen && <ImportSheet visible={importOpen} onClose={() => setImportOpen(false)} />}
    </>
  )
}

const styles = StyleSheet.create({
  filters: { gap: 8 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingHorizontal: 14, borderRadius: RADIUS.control },
  searchInput: { flex: 1, fontSize: 14, fontFamily: FONT.regular, paddingVertical: 0 },
  bleed: { marginHorizontal: -16 },
  chips: { gap: 8, paddingHorizontal: 16 },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: RADIUS.pill, justifyContent: "center" },
  chipText: { fontSize: 13, fontWeight: "500" },
  sortRow: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  dir: { width: 46, height: 46, borderRadius: RADIUS.control, alignItems: "center", justifyContent: "center" },
  list: { gap: 8 },
})
