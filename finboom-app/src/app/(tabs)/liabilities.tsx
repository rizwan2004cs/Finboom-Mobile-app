// Loans, laid out like the website's Liabilities page: heading with +, four summary cards, one card per loan
// with its repayment progress.

import { useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { CreditCard, Plus } from "lucide-react-native"
import { CategoryIcon } from "@/components/category-icon"
import { HeadingButton, Screen } from "@/components/screen"
import { LoanInsights } from "@/components/loan-insights"
import { LiabilityForm } from "@/components/forms/liability-form"
import { EmptyState } from "@/components/ui/empty-state"
import { ItemCard, StatCard, StatRow } from "@/components/ui/item-card"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { LIABILITY_TYPES } from "@/lib/constants"
import { summarizeCards } from "@/lib/finance/accounts"
import type { Account, Liability, Transaction } from "@/lib/types"

export default function LiabilitiesScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Liability | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined

  const { data: liabilities = [], isPending: liabilitiesPending } = useOfflineQuery<Liability>("liabilities", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "outstanding_amount", ascending: false },
  })

  const { data: accounts = [], isPending: accountsPending } = useOfflineQuery<Account>("accounts", user?.id, { filters, enabled: !!activeProfile })
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, { filters, enabled: !!activeProfile })
  const del = useDeleteMutation("liabilities", { successMessage: "Liability deleted" })

  // Old "Credit Card Debt" rows are card dues, not loans.
  const loans = liabilities.filter((l) => l.liability_type !== "credit_card")
  const oldCardDues = liabilities.filter((l) => l.liability_type === "credit_card").reduce((x, l) => x + (Number(l.outstanding_amount) || 0), 0)
  const total = loans.reduce((sum, l) => sum + (Number(l.outstanding_amount) || 0), 0)

  const openAdd = () => {
    setEditing(null)
    setFormOpen(true)
  }
  const openEdit = (l: Liability) => {
    setEditing(l)
    setFormOpen(true)
  }

  const emi = liabilities.reduce((x, l) => x + (Number(l.emi_amount) || 0), 0)
  const original = loans.reduce((x, l) => x + (Number(l.original_amount) || 0), 0)
  const { cards, totalOutstanding: cardDues } = summarizeCards(accounts, transactions)
  const confirmDelete = (l: Liability) =>
    Alert.alert("Delete this liability?", l.name, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => del.mutate(l.id) },
    ])

  return (
    <>
      <Screen
        loading={liabilitiesPending || accountsPending || transactionsPending} skeleton="stats"
        title="Liabilities"
        subtitle={`${loans.length} active loan${loans.length === 1 ? "" : "s"}${cards.length ? ` · ${cards.length} card${cards.length === 1 ? "" : "s"}` : ""}`}
        right={<HeadingButton Icon={Plus} label="Add loan" primary onPress={openAdd} />}
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <StatRow>
          <StatCard label="Loans outstanding" value={formatCompact(total)} />
          <StatCard label="Card dues" value={formatCompact(cardDues + oldCardDues)} />
        </StatRow>
        <StatRow>
          <StatCard label="Monthly EMI" value={formatCompact(emi)} />
          <StatCard label="Paid off" value={formatCompact(Math.max(0, original - total))} />
        </StatRow>

        <LoanInsights liabilities={liabilities} transactions={transactions} />

        {liabilities.length === 0 ? (
          <EmptyState icon={CreditCard} title="No liabilities" subtitle="Track your loans and EMIs" />
        ) : (
          <View style={styles.list}>
            {liabilities.map((l) => {
              const type = LIABILITY_TYPES.find((x) => x.id === l.liability_type)
              const paid = Number(l.original_amount) > 0 ? ((Number(l.original_amount) - Number(l.outstanding_amount)) / Number(l.original_amount)) * 100 : 0
              return (
                <ItemCard
                  key={l.id}
                  icon={<CategoryIcon name={type?.icon} color={t.ink} />}
                  title={l.name}
                  details={[{ text: type?.label ?? l.liability_type }, { text: `${Number(l.interest_rate) || 0}% p.a.${l.emi_amount ? ` · ${formatCompact(Number(l.emi_amount))}/mo` : ""}` }]}
                  value={formatCompact(Number(l.outstanding_amount) || 0)}
                  onEdit={() => openEdit(l)}
                  onDelete={() => confirmDelete(l)}
                >
                  <View style={[styles.track, { backgroundColor: t.sunken }]}>
                    <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, paid))}%`, backgroundColor: t.ink }]} />
                  </View>
                  <View style={styles.foot}>
                    <Text style={[styles.small, { color: t.inkFaint }]}>{Math.max(0, paid).toFixed(0)}% paid</Text>
                    {l.end_date ? <Text style={[styles.small, { color: t.inkFaint }]}>Due {new Date(`${l.end_date}T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</Text> : null}
                  </View>
                </ItemCard>
              )
            })}
          </View>
        )}
      </Screen>
      {formOpen && (
        <LiabilityForm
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
  list: { gap: 8 },
  track: { height: 6, borderRadius: 3, overflow: "hidden", marginTop: 12 },
  foot: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  small: { fontSize: 11 },
  fill: { height: 6, borderRadius: 3 },
})
