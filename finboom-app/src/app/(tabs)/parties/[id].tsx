// One person: balance, totals by type, settle or add an entry, and every entry with them.

import { useState } from "react"
import { Alert, StyleSheet, View } from "react-native"
import { useLocalSearchParams } from "expo-router"
import { useQueryClient } from "@tanstack/react-query"
import { Pencil, Trash2, UserX } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { ENTRY, PartyEntryCard } from "@/components/party-entry"
import { PartyForm } from "@/components/forms/party-form"
import { PartyTransactionForm, type PtType } from "@/components/forms/party-transaction-form"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { StatCard, StatRow } from "@/components/ui/item-card"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { deletePartyEntries } from "@/lib/finance/delete-party"
import { outstandingByEntry, partyNetBalances } from "@/lib/finance/parties"
import { goBack } from "@/lib/go-back"
import { deleteRow } from "@/lib/offline"
import type { Party, PartyTransaction } from "@/lib/types"

export default function PartyScreen() {
  const t = useTheme()
  const toast = useToast()
  const qc = useQueryClient()
  const { id } = useLocalSearchParams<{ id: string }>()
  const { user } = useUser()
  const { formatCompact } = useCurrency()
  const [form, setForm] = useState<{ type?: PtType } | null>(null)
  const [editing, setEditing] = useState(false)
  const { data: parties = [], isLoading } = useOfflineQuery<Party>("parties", user?.id, { order: { column: "name", ascending: true } })
  const { data: all = [] } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id, { order: { column: "date", ascending: false } })

  const party = parties.find((p) => p.id === id)
  const entries = all.filter((e) => e.party_id === id)
  const balance = partyNetBalances(entries).get(id) ?? 0
  const outstanding = outstandingByEntry(entries)
  const sum = (type: PtType) => formatCompact(entries.reduce((s, e) => s + (e.type === type ? Number(e.amount) : 0), 0))

  const remove = async (rows: PartyTransaction[], alsoParty: boolean) => {
    let ok = await deletePartyEntries(user!.id, rows, all)
    if (ok && alsoParty) ok = !(await deleteRow("parties", id)).error
    for (const key of ["parties", "party_transactions", "transactions", "sip_payments"]) qc.invalidateQueries({ queryKey: [key] })
    if (!ok) return toast.error("Couldn't delete everything. Try again.")
    toast.success(alsoParty ? "Party deleted" : "Entry deleted")
    if (alsoParty) goBack()
  }
  const confirm = (title: string, message: string | undefined, onPress: () => void) =>
    Alert.alert(title, message, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress }])

  if (!party) {
    return (
      <Screen title="Party" onBack={goBack} loading={isLoading}>
        <EmptyState icon={UserX} title="Party not found" subtitle="It may have been deleted." />
      </Screen>
    )
  }

  return (
    <>
      <Screen
        key={id}
        title={party.name}
        subtitle={[party.phone, party.notes].filter(Boolean).join(" · ") || undefined}
        onBack={goBack}
        right={
          <>
            <HeadingButton Icon={Pencil} label="Edit party" onPress={() => setEditing(true)} />
            <HeadingButton
              Icon={Trash2}
              label="Delete party"
              onPress={() => confirm(`Delete ${party.name}?`, "This will also delete all transactions with this party. This cannot be undone.", () => remove(entries, true))}
            />
          </>
        }
      >
        <GlassCard padding={18}>
          <Text style={[styles.small, { color: t.inkFaint }]}>{balance > 0 ? "They owe you" : balance < 0 ? "You owe" : "All settled"}</Text>
          <Text style={[styles.balance, { color: balance > 0 ? t.positive : t.ink }]}>{formatCompact(Math.abs(balance))}</Text>
          <View style={styles.actions}>
            {balance !== 0 && (
              <GlassButton
                label={balance > 0 ? "Record Payment Received" : "Record Payment Made"}
                variant="primary"
                fullWidth
                onPress={() => setForm({ type: balance > 0 ? "received_back" : "paid_back" })}
              />
            )}
            <GlassButton label="Add Transaction" fullWidth onPress={() => setForm({})} />
          </View>
        </GlassCard>
        <StatRow>
          <StatCard label={ENTRY.lent.label} value={sum("lent")} />
          <StatCard label={ENTRY.received_back.label} value={sum("received_back")} />
        </StatRow>
        <StatRow>
          <StatCard label={ENTRY.borrowed.label} value={sum("borrowed")} />
          <StatCard label={ENTRY.paid_back.label} value={sum("paid_back")} />
        </StatRow>
        <Text style={[styles.section, { color: t.ink }]}>All Transactions</Text>
        {entries.length === 0 && <Text style={[styles.small, { color: t.inkFaint }]}>No transactions yet.</Text>}
        {entries.map((e) => (
          <PartyEntryCard
            key={e.id}
            entry={e}
            outstanding={outstanding}
            onDelete={() => confirm("Delete this entry?", e.linked_transaction_id ? "Its linked transaction will be deleted too." : undefined, () => remove([e], false))}
          />
        ))}
      </Screen>
      {form && <PartyTransactionForm visible preselectedPartyId={id} preselectedType={form.type} onClose={() => setForm(null)} />}
      {editing && <PartyForm editing={party} onClose={() => setEditing(false)} />}
    </>
  )
}

const styles = StyleSheet.create({
  small: { fontSize: 13, lineHeight: 18 },
  balance: { fontSize: 28, fontWeight: "700", letterSpacing: -0.5, marginTop: 2 },
  actions: { gap: 8, marginTop: 14 },
  section: { fontSize: 15, fontWeight: "600", marginTop: 4 },
})
