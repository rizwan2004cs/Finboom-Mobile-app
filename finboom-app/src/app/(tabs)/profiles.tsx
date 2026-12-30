// Profiles, like the website: combined net worth, then each profile with its own totals. Tap to switch.

import { useState } from "react"
import { Alert, StyleSheet, View } from "react-native"
import { useQueryClient } from "@tanstack/react-query"
import { Check, Plus, Trash2, Users } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { ChipGrid, Field, TextField } from "@/components/ui/field"
import { FormSheet } from "@/components/ui/form-sheet"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useProfile } from "@/hooks/use-profile"
import { deleteProfileData } from "@/lib/finance/delete-profile"
import { computeNetWorth } from "@/lib/finance/net-worth"
import { goBack } from "@/lib/go-back"
import { deleteRow, insertRow } from "@/lib/offline"
import type { Account, Asset, Liability, Profile, Transaction } from "@/lib/types"

const TYPES = ["spouse", "parent", "child", "personal", "business"].map((id) => ({ id, label: id.charAt(0).toUpperCase() + id.slice(1) }))

export default function ProfilesScreen() {
  const t = useTheme()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useUser()
  const { formatCompact } = useCurrency()
  const { profiles, activeProfile, switchProfile, reloadProfiles } = useProfile()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const { data: assets = [], isPending: assetsPending } = useOfflineQuery<Asset>("assets", user?.id, {})
  const { data: liabilities = [], isPending: liabilitiesPending } = useOfflineQuery<Liability>("liabilities", user?.id, {})
  const { data: accounts = [], isPending: accountsPending } = useOfflineQuery<Account>("accounts", user?.id, {})
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, {})

  const wealth = profiles.map((p) => {
    const mine = <T extends { profile_id?: string | null }>(rows: T[]) => rows.filter((r) => r.profile_id === p.id)
    return { profile: p, ...computeNetWorth({ assets: mine(assets), liabilities: mine(liabilities), accounts: mine(accounts), transactions: mine(transactions) }) }
  })

  const confirmDelete = (p: Profile) => {
    if (p.id === activeProfile?.id) return Alert.alert("This profile is in use", "Switch to another profile first, then delete it.")
    Alert.alert(`Delete ${p.name}?`, "This deletes the profile and everything in it. This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true)
          const ok = (await deleteProfileData(user!.id, p.id)) && !(await deleteRow("profiles", p.id)).error
          setDeleting(false)
          await reloadProfiles()
          qc.invalidateQueries()
          if (ok) toast.success("Profile deleted")
          else toast.error("Couldn't delete everything. Try again.")
        },
      },
    ])
  }

  return (
    <>
      <Screen
        loading={assetsPending || liabilitiesPending || accountsPending || transactionsPending} skeleton="list"
        title="Profiles"
        subtitle="Manage family & business profiles"
        onBack={goBack}
        right={<HeadingButton Icon={Plus} label="New profile" primary onPress={() => setAdding(true)} />}
      >
        {profiles.length === 0 ? (
          <EmptyState icon={Users} title="No profiles yet" subtitle="Profiles keep personal, family and business money apart." />
        ) : (
          <GlassCard padding={18}>
            <Text style={[styles.small, { color: t.inkFaint }]}>Consolidated Net Worth</Text>
            <Text style={[styles.total, { color: t.ink }]}>{formatCompact(wealth.reduce((s, w) => s + w.netWorth, 0))}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>Across {profiles.length} profile{profiles.length === 1 ? "" : "s"}</Text>
          </GlassCard>
        )}
        {wealth.map(({ profile: p, netWorth, totalAssets, totalLiabilities }) => {
          const active = p.id === activeProfile?.id
          return (
            <Pressable
              key={p.id}
              onPress={() => switchProfile(p.id)}
              style={[styles.card, { backgroundColor: t.surface, borderColor: active ? t.ink : t.border }]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Switch to ${p.name}`}
            >
              <View style={styles.head}>
                <View style={styles.flex}>
                  <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={[styles.small, styles.type, { color: t.inkFaint }]}>{p.type}{active ? " · active" : ""}</Text>
                </View>
                {active ? <Check size={19} color={t.ink} /> : (
                  <Pressable onPress={() => confirmDelete(p)} disabled={deleting} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Delete ${p.name}`}>
                    <Trash2 size={16} color={t.inkFaint} />
                  </Pressable>
                )}
              </View>
              <View style={styles.figures}>
                {([["Assets", totalAssets], ["Liabilities", totalLiabilities], ["Net Worth", netWorth]] as const).map(([label, value]) => (
                  <View key={label} style={styles.flex}>
                    <Text style={[styles.small, { color: t.inkFaint }]}>{label}</Text>
                    <Text style={[styles.value, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{formatCompact(value)}</Text>
                  </View>
                ))}
              </View>
            </Pressable>
          )
        })}
      </Screen>
      {adding && <ProfileForm onClose={() => setAdding(false)} onSaved={reloadProfiles} />}
    </>
  )
}

function ProfileForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<unknown> }) {
  const { user } = useUser()
  const [name, setName] = useState("")
  const [type, setType] = useState("spouse")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onSubmit = async () => {
    if (!user || !name.trim()) return
    setSaving(true)
    const res = await insertRow<Profile>("profiles", { user_id: user.id, name: name.trim(), type, is_default: false })
    if (!res.error) await onSaved()
    setSaving(false)
    if (res.error) setError("Couldn't add this profile. Try again.")
    else onClose()
  }
  return (
    <FormSheet visible onClose={onClose} title="New Profile" submitLabel="Create" submitting={saving} submitDisabled={!name.trim()} onSubmit={onSubmit} error={error}>
      <Field label="Profile Name"><TextField value={name} onChangeText={setName} placeholder="e.g. Spouse, Parents, Business" /></Field>
      <Field label="Type"><ChipGrid options={TYPES} value={type} onChange={setType} /></Field>
    </FormSheet>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  small: { fontSize: 12, lineHeight: 17 },
  total: { fontSize: 26, fontWeight: "700", letterSpacing: -0.5, marginVertical: 2 },
  card: { borderWidth: 1, borderRadius: RADIUS.card, padding: 16, gap: 14 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "600" },
  type: { textTransform: "capitalize" },
  figures: { flexDirection: "row", gap: 10 },
  value: { fontSize: 15, fontWeight: "600" },
})
