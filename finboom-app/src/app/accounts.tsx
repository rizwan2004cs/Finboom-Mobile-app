// Cash, bank and credit-card accounts with live balances. Tap an account for its actions: edit,
// adjust the balance, transfer money or pay a card bill, delete. Balances come from the shared
// finance helpers, so the numbers are identical to the website's Cash & Bank page.

import { useState } from "react"
import { View, StyleSheet, RefreshControl, Alert } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useQueryClient } from "@tanstack/react-query"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { ArrowLeftRight, CreditCard, Landmark, Pencil, SlidersHorizontal, Trash2, type LucideIcon } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Fab } from "@/components/ui/fab"
import { Sheet } from "@/components/ui/sheet"
import { AccountForm } from "@/components/forms/account-form"
import { AdjustBalanceForm } from "@/components/forms/adjust-balance-form"
import { TransferForm } from "@/components/forms/transfer-form"
import { useToast } from "@/components/toast"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { deleteRow, updateRow } from "@/lib/offline"
import { lastAccountKey } from "@/lib/accounts/transaction-account"
import {
  accountBalance, cardOutstanding, cashAndBankAccounts, formatLedgerBalance, isCreditCard, summarizeCards,
} from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

const dueText = (days: number | null) =>
  days === null ? "" : days === 0 ? "due today" : days > 0 ? `due in ${days}d` : `${-days}d overdue`

type Modal =
  | { kind: "add" }
  | { kind: "edit"; account: Account }
  | { kind: "adjust"; account: Account }
  | { kind: "transfer"; fromId?: string; toId?: string; amountInr?: number }

export default function AccountsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()
  const qc = useQueryClient()
  const toast = useToast()
  const [actions, setActions] = useState<Account | null>(null)
  const [modal, setModal] = useState<Modal | null>(null)

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const { data: accounts = [] } = useOfflineQuery<Account>("accounts", user?.id, {
    filters,
    enabled: !!activeProfile,
    order: { column: "created_at", ascending: true },
  })
  const { data: transactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const cashBank = cashAndBankAccounts(accounts)
  const cashBankTotal = cashBank.reduce((s, a) => s + accountBalance(a, transactions), 0)
  const { cards, totalOutstanding } = summarizeCards(accounts, transactions)

  const open = (m: Modal) => {
    setActions(null)
    setModal(m)
  }

  // Deleting keeps the transactions; they are just unlinked from the account (as on the website).
  const confirmDelete = (account: Account) => {
    setActions(null)
    Alert.alert(
      `Delete "${account.name}"?`,
      "Its transactions are kept but will no longer be linked to any account.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            for (const tx of transactions.filter((x) => x.account_id === account.id)) {
              await updateRow("transactions", tx.id, { account_id: null })
            }
            const res = await deleteRow("accounts", account.id)
            if (res.error) return
            if (activeProfile) {
              const key = lastAccountKey(activeProfile.id)
              if ((await AsyncStorage.getItem(key)) === account.id) await AsyncStorage.removeItem(key)
            }
            qc.invalidateQueries({ queryKey: ["accounts"] })
            qc.invalidateQueries({ queryKey: ["transactions"] })
            toast.success("Account deleted")
          },
        },
      ],
    )
  }

  const row = (a: Account, balance: number, meta: string, valueColor: string, onPress: () => void) => (
    <Pressable key={a.id} onPress={onPress}>
      <GlassCard padding={16}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{a.name}</Text>
            <Text style={[styles.meta, { color: t.inkMuted }]}>{meta}</Text>
          </View>
          <Text style={[styles.value, { color: valueColor }]}>
            {formatLedgerBalance(isCreditCard(a), balance, formatCompact)}
          </Text>
        </View>
      </GlassCard>
    </Pressable>
  )

  const actionRows = (a: Account): { label: string; Icon: LucideIcon; onPress: () => void; danger?: boolean }[] => {
    const card = isCreditCard(a)
    const balance = accountBalance(a, transactions)
    return [
      { label: "Edit", Icon: Pencil, onPress: () => open({ kind: "edit", account: a }) },
      { label: "Adjust balance", Icon: SlidersHorizontal, onPress: () => open({ kind: "adjust", account: a }) },
      card
        ? { label: "Pay bill", Icon: CreditCard, onPress: () => open({ kind: "transfer", toId: a.id, amountInr: cardOutstanding(balance) }) }
        : { label: "Transfer money", Icon: ArrowLeftRight, onPress: () => open({ kind: "transfer", fromId: a.id }) },
      { label: "Delete", Icon: Trash2, onPress: () => confirmDelete(a), danger: true },
    ]
  }

  return (
    <>
      <Screen
        title="Cash & Bank"
        refreshControl={
          <RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />
        }
      >
        {accounts.length === 0 ? (
          <EmptyState
            icon={Landmark}
            title="No accounts yet"
            subtitle="Add your cash, bank accounts and credit cards to track balances and card dues."
          />
        ) : (
          <>
            <GlassCard elevated>
              <Text style={[styles.label, { color: t.inkMuted }]}>Cash &amp; bank</Text>
              <Text style={[styles.total, { color: t.ink }]}>{formatCompact(cashBankTotal)}</Text>
            </GlassCard>

            {cashBank.map((a) => {
              const balance = accountBalance(a, transactions)
              return row(a, balance, a.type === "cash" ? "Cash" : "Bank", balance < 0 ? t.negative : t.ink, () => setActions(a))
            })}

            {cards.length > 0 && (
              <>
                <GlassCard elevated>
                  <Text style={[styles.label, { color: t.inkMuted }]}>Credit card dues</Text>
                  <Text style={[styles.total, { color: t.negative }]}>{formatCompact(totalOutstanding)}</Text>
                </GlassCard>
                {cards.map((c) =>
                  row(
                    c.account,
                    c.balance,
                    [
                      c.available !== null ? `${formatCompact(c.available)} available` : null,
                      c.outstanding > 0 ? dueText(c.daysToDue) : null,
                    ].filter(Boolean).join(" · ") || "Credit card",
                    c.outstanding > 0 ? t.negative : t.ink,
                    () => setActions(c.account),
                  ),
                )}
              </>
            )}
          </>
        )}
      </Screen>
      <Fab onPress={() => setModal({ kind: "add" })} />

      <Sheet visible={!!actions} onClose={() => setActions(null)} title={actions?.name ?? ""}>
        {actions &&
          actionRows(actions).map(({ label, Icon, onPress, danger }) => (
            <Pressable key={label} onPress={onPress} style={styles.action}>
              <Icon size={18} color={danger ? t.negative : t.ink} />
              <Text style={[styles.actionText, { color: danger ? t.negative : t.ink }]}>{label}</Text>
            </Pressable>
          ))}
      </Sheet>

      {modal?.kind === "add" && <AccountForm visible onClose={() => setModal(null)} />}
      {modal?.kind === "edit" && <AccountForm visible editing={modal.account} onClose={() => setModal(null)} />}
      {modal?.kind === "adjust" && (
        <AdjustBalanceForm
          visible
          account={modal.account}
          currentBalance={accountBalance(modal.account, transactions)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.kind === "transfer" && (
        <TransferForm
          visible
          accounts={accounts}
          transactions={transactions}
          defaultFromId={modal.fromId}
          defaultToId={modal.toId}
          defaultAmountInr={modal.amountInr}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: "500" },
  total: { fontSize: 28, fontWeight: "800", letterSpacing: -0.6, marginTop: 2 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
  value: { fontSize: 15, fontWeight: "700" },
  action: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 14 },
  actionText: { fontSize: 16, fontWeight: "500" },
})
