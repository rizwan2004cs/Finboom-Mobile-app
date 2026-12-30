// Transactions, laid out like the website's page: heading with +, three summary cards, month / account / type
// filters, then one card per entry grouped by date. Transfers and balance adjustments are listed (they move
// balances) but never counted as income or spending.

import { CategoryInsights } from "@/components/category-insights"
import { StatementForm } from "@/components/forms/statement-form"
import { useMemo, useState } from "react"
import { Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useQueryClient } from "@tanstack/react-query"
import {
  Banknote, Calendar, CircleArrowDown, CircleArrowUp, CreditCard, FileText, Landmark, Plus, Receipt, User,
} from "lucide-react-native"
import { CategoryIcon } from "@/components/category-icon"
import { HeadingButton, Screen } from "@/components/screen"
import { TransactionForm } from "@/components/forms/transaction-form"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { Segmented } from "@/components/ui/field"
import { ItemCard, StatCard, StatRow } from "@/components/ui/item-card"
import { Select } from "@/components/ui/select"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { formatDay } from "@/lib/calendar"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { ADJUSTMENT_CATEGORY, EXPENSE_CATEGORIES, INCOME_CATEGORIES, TRANSFER_CATEGORY } from "@/lib/constants"
import { isAccountMovement } from "@/lib/finance/accounts"
import { deleteTransactionWithLinks } from "@/lib/finance/delete-transaction"
import { sipStatusForMonth, sumCashflow, transactionsInMonth } from "@/lib/finance/monthly-cashflow"
import { SipChecklist } from "@/components/sip-checklist"
import { useAccounts } from "@/hooks/use-accounts"
import type { Party, Sip, SipPayment, PartyTransaction, Transaction } from "@/lib/types"

type TypeFilter = "all" | "income" | "expense"

// Keyed by type too: "other" exists for both income and expense.
const CATEGORY = new Map<string, { label: string; icon: string }>([
  ...EXPENSE_CATEGORIES.map((c) => [`expense:${c.id}`, c] as [string, { label: string; icon: string }]),
  ...INCOME_CATEGORIES.map((c) => [`income:${c.id}`, c] as [string, { label: string; icon: string }]),
  [TRANSFER_CATEGORY, { label: "Transfer", icon: "ArrowLeftRight" }],
  [ADJUSTMENT_CATEGORY, { label: "Balance Adjustment", icon: "SlidersHorizontal" }],
])

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
const shift = (key: string, by: number) => {
  const [y, m] = key.split("-").map(Number)
  return monthKey(new Date(y, m - 1 + by, 1))
}
const monthTitle = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
}
const dayTitle = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })

export default function TransactionsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const qc = useQueryClient()
  const toast = useToast()

  const [formOpen, setFormOpen] = useState(false)
  const [statement, setStatement] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [month, setMonth] = useState(() => monthKey(new Date()))
  const [type, setType] = useState<TypeFilter>("all")
  const [accountId, setAccountId] = useState<string>("all")

  const filters = activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "date", ascending: false },
  })
  const { accounts } = useAccounts()
  const { data: sips = [] } = useOfflineQuery<Sip>("sips", user?.id, { filters, enabled: !!activeProfile })
  const { data: sipPayments = [] } = useOfflineQuery<SipPayment>("sip_payments", user?.id, { enabled: !!activeProfile })
  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id)
  const { data: partyTx = [] } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id)
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const partyByTx = useMemo(() => {
    const names = new Map(parties.map((x) => [x.id, x.name]))
    return new Map(partyTx.filter((x) => x.linked_transaction_id).map((x) => {
      const due = x.due_date ? ` · Due ${formatDay(x.due_date)}` : ""
      return [x.linked_transaction_id!, `${names.get(x.party_id) ?? "Party"}${due}`]
    }))
  }, [parties, partyTx])

  const byAccount = accountId === "all" ? transactions : transactions.filter((x) => (accountId === "none" ? !x.account_id : x.account_id === accountId))
  const inMonth = transactionsInMonth(byAccount, month)
  const today = todayLocalISO()
  const summaryRows = inMonth.filter((x) => month !== monthKey(new Date()) || x.date <= today)
  const { income, expense } = sumCashflow(summaryRows)
  const saved = income - expense
  // SIPs see the whole month: one paid from another account still counts as paid.
  const { unpaidAmount: sipsLeft } = sipStatusForMonth(sips, sipPayments, month, transactionsInMonth(transactions, month))
  const left = saved - sipsLeft
  const rate = income > 0 ? Math.round((saved / income) * 100) : null

  const visible = inMonth.filter((x) => type === "all" || x.type === type)
  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const x of visible) m.set(x.date, [...(m.get(x.date) ?? []), x])
    return [...m.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [visible])

  const isThisMonth = month === monthKey(new Date())
  const [y, m] = month.split("-").map(Number)
  const period = `1–${isThisMonth ? new Date().getDate() : new Date(y, m, 0).getDate()} ${monthTitle(month)}`
  const months = useMemo(() => {
    const now = monthKey(new Date())
    const oldest = transactions.reduce((o, x) => (x.date && x.date.slice(0, 7) < o ? x.date.slice(0, 7) : o), shift(now, -11))
    const out: { value: string; label: string }[] = []
    for (let k = now; k >= oldest && out.length < 120; k = shift(k, -1)) out.push({ value: k, label: monthTitle(k) })
    return out
  }, [transactions])

  // Deleting removes everything tied to the entry (the other leg of a transfer, its party entry), as on the website.
  const confirmDelete = (tx: Transaction) => {
    Alert.alert(
      "Delete this transaction?",
      tx.transfer_group_id ? "This is part of a transfer: both sides will be deleted." : partyByTx.has(tx.id) ? "Its linked party entry will be deleted too." : undefined,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const { error } = await deleteTransactionWithLinks(user!.id, tx)
            for (const key of ["transactions", "party_transactions", "sip_payments"]) qc.invalidateQueries({ queryKey: [key] })
            if (!error) toast.success("Transaction deleted")
          },
        },
      ],
    )
  }

  return (
    <>
      <Screen
        loading={transactionsPending} skeleton="list"
        title="Transactions"
        subtitle="Income & Expenses"
        right={
          <>
            <HeadingButton Icon={FileText} label="Download statement" onPress={() => setStatement(true)} />
            <HeadingButton Icon={Plus} label="Add transaction" primary onPress={() => { setEditing(null); setFormOpen(true) }} />
          </>
        }
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        <StatRow>
          <StatCard label="Income" Icon={CircleArrowUp} value={formatCompact(income)} sub={period} />
          <StatCard label="Expense" Icon={CircleArrowDown} value={formatCompact(expense)} sub={period} />
          <StatCard label="Savings rate" value={rate === null ? "0%" : `${rate}%`} sub={sipsLeft > 0 ? `${left >= 0 ? "Left" : "Short"} ${formatCompact(Math.abs(left))} ${left >= 0 ? "after" : "for"} ${formatCompact(sipsLeft)} SIPs` : `Left ${formatCompact(saved)}`} />
        </StatRow>

        <View style={styles.filters}>
          <View style={styles.filterRow}>
            <Select title="Month" Icon={Calendar} value={month} options={months} onChange={setMonth} style={styles.flex} />
            <Select
              title="Account"
              value={accountId}
              onChange={setAccountId}
              style={styles.flex}
              options={[{ value: "all", label: "All accounts" }, ...accounts.map((a) => ({ value: a.id, label: a.name })), { value: "none", label: "No account" }]}
            />
          </View>
          <Segmented<TypeFilter>
            options={[{ value: "all", label: "All" }, { value: "income", label: "Income" }, { value: "expense", label: "Expense" }]}
            value={type}
            onChange={setType}
          />
        </View>

        <SipChecklist sips={sips} payments={sipPayments} transactions={transactions} month={month} />

        <CategoryInsights transactions={summaryRows} period={period} />

        {groups.length === 0 ? (
          <EmptyState icon={Receipt} title="No transactions yet" subtitle="Nothing logged for these filters. Use + to add income or an expense." />
        ) : (
          groups.map(([date, rows]) => (
            <View key={date} style={styles.group}>
              <Text style={[styles.day, { color: t.inkFaint }]}>{dayTitle(date)}</Text>
              {rows.map((tx) => {
                const cat = CATEGORY.get(`${tx.type}:${tx.category}`) ?? CATEGORY.get(tx.category)
                const acct = tx.account_id ? accountById.get(tx.account_id) : undefined
                const party = partyByTx.get(tx.id)
                const isIncome = tx.type === "income"
                // Transfers and adjustments are managed from Cash & Bank; editing one side would break the other.
                const locked = isAccountMovement(tx) || !!tx.transfer_group_id
                return (
                  <ItemCard
                    key={tx.id}
                    icon={<CategoryIcon name={cat?.icon} color={t.ink} />}
                    title={tx.description || cat?.label || tx.category}
                    details={[
                      { text: cat?.label ?? tx.category },
                      ...(acct ? [{ text: acct.name, Icon: acct.type === "credit_card" ? CreditCard : acct.type === "cash" ? Banknote : Landmark }] : []),
                      ...(party ? [{ text: party, Icon: User }] : []),
                    ]}
                    value={`${isIncome ? "+" : "-"}${formatCompact(Math.abs(Number(tx.amount) || 0))}`}
                    valueColor={isIncome ? t.ink : t.inkMuted}
                    onEdit={locked ? undefined : () => { setEditing(tx); setFormOpen(true) }}
                    onDelete={() => confirmDelete(tx)}
                  />
                )
              })}
            </View>
          ))
        )}
      </Screen>
      {statement && <StatementForm accounts={accounts} accountId={accountById.has(accountId) ? accountId : ""} onClose={() => setStatement(false)} />}
      {formOpen && (
        <TransactionForm key={editing?.id ?? "new"} visible={formOpen} editing={editing} onClose={() => setFormOpen(false)} />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  filters: { gap: 8 },
  filterRow: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  group: { gap: 8 },
  day: { fontSize: 12, fontWeight: "500", paddingHorizontal: 4 },
})
