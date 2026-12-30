// Parties, laid out like the website: totals, overdue entries with Settle, then entries or people.

import { useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useQueryClient } from "@tanstack/react-query"
import { ChevronRight, HandCoins, Plus, UserPlus } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { FilterChips, PartyEntryCard, shortDate } from "@/components/party-entry"
import { PartyForm } from "@/components/forms/party-form"
import { PartyTransactionForm, type PtType } from "@/components/forms/party-transaction-form"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { Segmented } from "@/components/ui/field"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { StatCard, StatRow } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { deletePartyEntries } from "@/lib/finance/delete-party"
import { entryOutstanding, outstandingByEntry, overdueEntries, partyNetBalances, receivableDueInWindow } from "@/lib/finance/parties"
import type { Party, PartyTransaction } from "@/lib/types"

type Status = "all" | "receivable" | "payable" | "settled"
interface EntryForm { partyId?: string; type?: PtType; settlesId?: string; amount?: number }

export default function PartiesScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { user } = useUser()
  const { formatCompact } = useCurrency()
  const { triggerSync, status: sync } = useOffline()
  const [tab, setTab] = useState<"entries" | "people">("entries")
  const [type, setType] = useState<"all" | PtType>("all")
  const [status, setStatus] = useState<Status>("all")
  const [entryForm, setEntryForm] = useState<EntryForm | null>(null)
  const [addParty, setAddParty] = useState(false)

  const { data: parties = [], isPending: partiesPending } = useOfflineQuery<Party>("parties", user?.id, { order: { column: "name", ascending: true } })
  const { data: entries = [], isPending: entriesPending } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id, { order: { column: "date", ascending: false } })

  const today = todayLocalISO()
  const in30 = todayLocalISO(new Date(Date.now() + 30 * 86_400_000))
  const names = new Map(parties.map((p) => [p.id, p.name]))
  const net = partyNetBalances(entries)
  const balances = parties.map((p) => ({ party: p, balance: net.get(p.id) ?? 0, count: entries.filter((e) => e.party_id === p.id).length }))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
  const owed = balances.filter((b) => b.balance > 0)
  const owing = balances.filter((b) => b.balance < 0)
  const outstanding = outstandingByEntry(entries)
  const overdue = overdueEntries(entries, today, outstanding)
  const total = (list: typeof balances) => list.reduce((s, b) => s + Math.abs(b.balance), 0)
  const people = (n: number) => `${n} ${n === 1 ? "party" : "parties"}`

  const shownEntries = type === "all" ? entries : entries.filter((e) => e.type === type)
  const shownPeople = status === "receivable" ? owed : status === "payable" ? owing : status === "settled" ? balances.filter((b) => b.balance === 0) : balances

  const confirmDelete = (e: PartyTransaction) =>
    Alert.alert("Delete this entry?", e.linked_transaction_id ? "Its linked transaction will be deleted too." : undefined, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const ok = await deletePartyEntries(user!.id, [e], entries)
          for (const key of ["party_transactions", "transactions", "sip_payments"]) qc.invalidateQueries({ queryKey: [key] })
          if (ok) toast.success("Entry deleted")
          else toast.error("Couldn't delete this entry. Try again.")
        },
      },
    ])

  return (
    <>
      <Screen
        loading={partiesPending || entriesPending} skeleton="stats"
        title="Parties"
        subtitle="Track money given & received"
        right={
          <>
            <HeadingButton Icon={UserPlus} label="Add party" onPress={() => setAddParty(true)} />
            <HeadingButton Icon={Plus} label="Add entry" primary onPress={() => setEntryForm({})} />
          </>
        }
        refreshControl={<RefreshControl refreshing={sync === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        {parties.length === 0 ? (
          <EmptyState icon={HandCoins} title="No parties yet" subtitle="Track money you've lent to or borrowed from people." />
        ) : (
          <>
            <StatRow>
              <StatCard label="To receive" value={formatCompact(total(owed))} sub={people(owed.length)} />
              <StatCard label="To pay" value={formatCompact(total(owing))} sub={people(owing.length)} />
              <StatCard label="Next 30 days" value={formatCompact(receivableDueInWindow(entries, today, in30))} sub="receivable" />
            </StatRow>

            {overdue.length > 0 && (
              <GlassCard padding={16}>
                <Text style={[styles.section, { color: t.negative }]}>Overdue ({overdue.length})</Text>
                {overdue.map((e) => {
                  const left = entryOutstanding(e, outstanding)
                  const late = Math.round((Date.parse(today) - Date.parse(e.due_date!)) / 86_400_000)
                  const lent = e.type === "lent"
                  return (
                    <View key={e.id} style={styles.overdue}>
                      <View style={styles.flex}>
                        <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{names.get(e.party_id) ?? "Party"}</Text>
                        <Text style={[styles.small, { color: t.inkFaint }]}>{lent ? "They owe you" : "You owe"} · due {shortDate(e.due_date!)} · {late}d late</Text>
                      </View>
                      <Text style={[styles.amount, { color: t.ink }]}>{formatCompact(left)}</Text>
                      <GlassButton
                        label="Settle"
                        onPress={() => setEntryForm({ partyId: e.party_id, type: lent ? "received_back" : "paid_back", settlesId: e.id, amount: left })}
                      />
                    </View>
                  )
                })}
              </GlassCard>
            )}

            <Segmented
              options={[{ value: "entries", label: "Transactions" }, { value: "people", label: `Parties (${parties.length})` }]}
              value={tab}
              onChange={setTab}
            />

            {tab === "entries" ? (
              <>
                <FilterChips
                  options={[{ id: "all", label: "All" }, { id: "lent", label: "Gave" }, { id: "received_back", label: "Received Back" }, { id: "borrowed", label: "Borrowed" }, { id: "paid_back", label: "Paid Back" }]}
                  value={type}
                  onChange={setType}
                />
                {shownEntries.length === 0 && <Text style={[styles.none, { color: t.inkFaint }]}>No transactions here.</Text>}
                {shownEntries.map((e) => (
                  <PartyEntryCard key={e.id} entry={e} name={names.get(e.party_id) ?? "Party"} outstanding={outstanding} onDelete={() => confirmDelete(e)} />
                ))}
              </>
            ) : (
              <>
                <FilterChips
                  options={[{ id: "all", label: "All" }, { id: "receivable", label: "Receivable" }, { id: "payable", label: "Payable" }, { id: "settled", label: "Settled" }]}
                  value={status}
                  onChange={setStatus}
                />
                {shownPeople.length === 0 && <Text style={[styles.none, { color: t.inkFaint }]}>No parties here.</Text>}
                {shownPeople.map(({ party, balance, count }) => (
                  <Pressable
                    key={party.id}
                    onPress={() => router.navigate(`/parties/${party.id}` as never)}
                    style={[styles.person, { backgroundColor: t.surface, borderColor: t.border }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${party.name}`}
                  >
                    <View style={[styles.initial, { backgroundColor: t.sunken }]}>
                      <Text style={[styles.name, { color: t.ink }]}>{party.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{party.name}</Text>
                      <Text style={[styles.small, { color: t.inkFaint }]}>{count} transaction{count === 1 ? "" : "s"}</Text>
                    </View>
                    <View style={styles.right}>
                      <Text style={[styles.amount, { color: balance > 0 ? t.positive : t.ink }]}>
                        {balance === 0 ? "Settled" : `${balance > 0 ? "+" : "−"}${formatCompact(Math.abs(balance))}`}
                      </Text>
                      {balance !== 0 && <Text style={[styles.small, { color: t.inkFaint }]}>{balance > 0 ? "will receive" : "you owe"}</Text>}
                    </View>
                    {balance !== 0 && (
                      <GlassButton label="Settle" onPress={() => setEntryForm({ partyId: party.id, type: balance > 0 ? "received_back" : "paid_back", amount: Math.abs(balance) })} />
                    )}
                    <ChevronRight size={16} color={t.inkFaint} />
                  </Pressable>
                ))}
              </>
            )}
          </>
        )}
      </Screen>
      {entryForm && (
        <PartyTransactionForm
          visible
          preselectedPartyId={entryForm.partyId}
          preselectedType={entryForm.type}
          settlesId={entryForm.settlesId}
          prefillAmount={entryForm.amount}
          onClose={() => setEntryForm(null)}
        />
      )}
      {addParty && <PartyForm onClose={() => setAddParty(false)} />}
    </>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  section: { fontSize: 14, fontWeight: "600" },
  overdue: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  name: { fontSize: 14, fontWeight: "500" },
  amount: { fontSize: 15, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 17 },
  none: { fontSize: 14, textAlign: "center", paddingVertical: 28 },
  person: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderWidth: 1, borderRadius: RADIUS.card },
  initial: { width: 38, height: 38, borderRadius: RADIUS.control, alignItems: "center", justifyContent: "center" },
  right: { alignItems: "flex-end" },
})
