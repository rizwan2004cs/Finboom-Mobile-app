// SIPs, laid out like the website: total in the heading, this month's checklist, then one card per SIP.

import { goBack } from "@/lib/go-back"
import { useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { Bell, BellOff, CalendarClock, Plus, Repeat } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { SipChecklist } from "@/components/sip-checklist"
import { SipForm } from "@/components/forms/sip-form"
import { EmptyState } from "@/components/ui/empty-state"
import { ItemCard } from "@/components/ui/item-card"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { ordinal } from "@/lib/finance/format"
import type { Sip, SipPayment, Transaction } from "@/lib/types"

export default function SipsScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const del = useDeleteMutation("sips", { successMessage: "SIP deleted" })
  const [form, setForm] = useState<{ editing: Sip | null } | null>(null)

  const q = { filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined, enabled: !!activeProfile }
  const { data: sips = [], isPending: sipsPending } = useOfflineQuery<Sip>("sips", user?.id, { ...q, order: { column: "sip_day", ascending: true } })
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, q)
  const { data: payments = [], isPending: paymentsPending } = useOfflineQuery<SipPayment>("sip_payments", user?.id, { enabled: !!activeProfile })

  const active = sips.filter((s) => s.active)
  const monthly = active.reduce((sum, s) => sum + (Number(s.amount) || 0), 0)
  const confirmDelete = (s: Sip) =>
    Alert.alert("Delete this SIP?", s.name, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(s.id) },
    ])

  return (
    <>
      <Screen
        loading={sipsPending || paymentsPending} skeleton="list"
        title="SIPs"
        subtitle={active.length ? `${formatCompact(monthly)}/mo across ${active.length} active` : "Track your recurring investments"}
        onBack={goBack}
        right={<HeadingButton Icon={Plus} label="Add SIP" primary onPress={() => setForm({ editing: null })} />}
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <SipChecklist sips={sips} payments={payments} transactions={transactions} />
        {sips.length === 0 ? (
          <EmptyState icon={Repeat} title="No SIPs yet" subtitle="Add your monthly mutual fund SIPs and get a reminder before each debit." />
        ) : (
          sips.map((s) => (
            <View key={s.id} style={!s.active && styles.paused}>
              <ItemCard
                icon={<Repeat size={19} color={t.ink} strokeWidth={1.6} />}
                title={s.name}
                details={[
                  ...(s.fund_name && s.fund_name !== s.name ? [{ text: s.fund_name }] : []),
                  { text: `${ordinal(s.sip_day)} every month`, Icon: CalendarClock },
                  { text: s.reminder_enabled ? "Reminder on" : "Reminder off", Icon: s.reminder_enabled ? Bell : BellOff },
                ]}
                value={formatCompact(Number(s.amount) || 0)}
                onEdit={() => setForm({ editing: s })}
                onDelete={() => confirmDelete(s)}
              >
                {!s.active && <Text style={[styles.note, { color: t.inkFaint }]}>Paused: excluded from totals and reminders</Text>}
              </ItemCard>
            </View>
          ))
        )}
      </Screen>
      {form && <SipForm key={form.editing?.id ?? "new"} visible editing={form.editing} onClose={() => setForm(null)} />}
    </>
  )
}

const styles = StyleSheet.create({
  paused: { opacity: 0.6 },
  note: { fontSize: 11, marginTop: 8 },
})
