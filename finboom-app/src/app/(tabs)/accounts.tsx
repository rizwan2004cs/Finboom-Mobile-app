// Cash, bank and credit-card accounts with live balances. Tap an account for its actions: edit,
// adjust the balance, transfer money or pay a card bill, delete. Balances come from the shared
// finance helpers, so the numbers are identical to the website's Cash & Bank page.

import { useEffect, useState } from "react"
import { View, StyleSheet, RefreshControl, Alert } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowLeftRight, Banknote, CreditCard, FileText, Landmark, List, Pencil, Plus, SlidersHorizontal, Star, Trash2, type LucideIcon } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { ItemCard } from "@/components/ui/item-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Sheet } from "@/components/ui/sheet"
import { AccountForm } from "@/components/forms/account-form"
import { AdjustBalanceForm } from "@/components/forms/adjust-balance-form"
import { TransferForm } from "@/components/forms/transfer-form"
import { useToast } from "@/components/toast"
import { RADIUS, useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useAccounts } from "@/hooks/use-accounts"
import { AccountLedger } from "@/components/account-ledger"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { deleteRow, updateRow } from "@/lib/offline"
import { StatementForm } from "@/components/forms/statement-form"
import { forgetAccount, getPrimaryAccount, setPrimaryAccount } from "@/lib/default-account"
import {
  accountBalance, cardOutstanding, cashAndBankAccounts, formatLedgerBalance, isCreditCard, summarizeCards,
} from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

type Modal =
  | { kind: "add" }
  | { kind: "edit"; account: Account }
  | { kind: "adjust"; account: Account }
  | { kind: "statement"; account: Account }
  | { kind: "ledger"; account: Account }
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
  const [storedPrimary, setPrimary] = useState<string | null>(null)
  const profileId = activeProfile?.id
  useEffect(() => {
    if (profileId) getPrimaryAccount(profileId).then(setPrimary)
  }, [profileId])
  const toggleDefault = (a: Account) => {
    const next = primary === a.id ? null : a.id
    setActions(null)
    setPrimary(next)
    if (profileId) setPrimaryAccount(profileId, next)
    toast.success(next ? `New entries start with ${a.name}` : "Default account cleared")
  }

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const { accounts, isPending: accountsPending } = useAccounts()
  const { data: transactions = [], isPending: transactionsPending } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const cashBank = cashAndBankAccounts(accounts)
  // A saved default may be a deleted account or, from before, a card: neither counts.
  const primary = cashBank.some((a) => a.id === storedPrimary) ? storedPrimary : null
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
              await forgetAccount(activeProfile.id, account.id)
              setPrimary((p) => (p === account.id ? null : p))
            }
            qc.invalidateQueries({ queryKey: ["accounts"] })
            qc.invalidateQueries({ queryKey: ["transactions"] })
            toast.success("Account deleted")
          },
        },
      ],
    )
  }

  const actionRows = (a: Account): { label: string; Icon: LucideIcon; onPress: () => void; danger?: boolean }[] => {
    const card = isCreditCard(a)
    const balance = accountBalance(a, transactions)
    return [
      { label: "Edit", Icon: Pencil, onPress: () => open({ kind: "edit", account: a }) },
      { label: "Adjust balance", Icon: SlidersHorizontal, onPress: () => open({ kind: "adjust", account: a }) },
      card
        ? { label: "Pay bill", Icon: CreditCard, onPress: () => open({ kind: "transfer", fromId: primary ?? undefined, toId: a.id, amountInr: cardOutstanding(balance) }) }
        : { label: "Transfer money", Icon: ArrowLeftRight, onPress: () => open({ kind: "transfer", fromId: a.id }) },
      ...(card ? [] : [{ label: primary === a.id ? "Remove as default" : "Set as default", Icon: Star, onPress: () => toggleDefault(a) }]),
      { label: "View entries", Icon: List, onPress: () => open({ kind: "ledger", account: a }) },
      { label: "Download statement", Icon: FileText, onPress: () => open({ kind: "statement", account: a }) },
      { label: "Delete", Icon: Trash2, onPress: () => confirmDelete(a), danger: true },
    ]
  }

  const shortDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })

  return (
    <>
      <Screen
        loading={accountsPending || transactionsPending} skeleton="list"
        title="Cash, Bank & Cards"
        subtitle={accounts.length === 0
          ? "Track where your money actually sits"
          : `${formatCompact(cashBankTotal)} in ${cashBank.length} account${cashBank.length === 1 ? "" : "s"}${totalOutstanding > 0 ? ` · ${formatCompact(totalOutstanding)} card dues` : ""}`}
        right={
          <>
            {accounts.length >= 2 && <HeadingButton Icon={ArrowLeftRight} label="Transfer money" onPress={() => setModal({ kind: "transfer" })} />}
            <HeadingButton Icon={Plus} label="Add account" primary onPress={() => setModal({ kind: "add" })} />
          </>
        }
        refreshControl={<RefreshControl refreshing={status === "syncing"} onRefresh={triggerSync} tintColor={t.inkMuted} />}
      >
        {accounts.length === 0 ? (
          <EmptyState icon={Landmark} title="No accounts yet" subtitle="Add your cash, bank accounts and credit cards, then tag transactions to keep every balance matching reality." />
        ) : (
          accounts.map((a) => {
            const balance = accountBalance(a, transactions)
            const card = cards.find((c) => c.account.id === a.id)
            const soon = card && card.outstanding > 0 && card.daysToDue !== null && card.daysToDue <= 3
            const Icon = card ? CreditCard : a.type === "cash" ? Banknote : Landmark
            return (
              <Pressable key={a.id} onPress={() => setActions(a)} pressScale={0.99} accessibilityRole="button" accessibilityLabel={`${a.name}. Open actions`}>
                <ItemCard
                  icon={<Icon size={20} color={t.ink} strokeWidth={1.6} />}
                  title={a.name}
                  value={formatLedgerBalance(isCreditCard(a), balance, formatCompact)}
                  valueColor={balance < 0 ? t.negative : t.ink}
                  details={(card
                    ? [
                        { text: "Credit card" },
                        ...(card.available !== null ? [{ text: `${formatCompact(card.available)} credit left` }] : []),
                      ]
                    : [{ text: a.type === "cash" ? "Cash" : "Bank" }]).concat(primary === a.id ? [{ text: "Default" }] : [])}
                >
                  {card && card.outstanding > 0 && cashBank.length > 0 && (
                    <View style={[styles.bill, { backgroundColor: t.sunken }]}>
                      <Text style={[styles.billText, { color: soon ? t.negative : t.inkFaint }]} numberOfLines={1}>
                        {card.dueDate ? `Bill due ${shortDate(card.dueDate)}${card.daysToDue === 0 ? " (today)" : ` (${card.daysToDue}d)`}` : "Outstanding"}
                      </Text>
                      <Pressable
                        onPress={() => setModal({ kind: "transfer", fromId: primary ?? undefined, toId: a.id, amountInr: card.outstanding })}
                        hitSlop={8}
                        style={[styles.pay, { backgroundColor: t.ink }]}
                        accessibilityRole="button"
                        accessibilityLabel={`Pay ${a.name} bill`}
                      >
                        <Text style={[styles.payText, { color: t.canvas }]}>Pay bill</Text>
                      </Pressable>
                    </View>
                  )}
                </ItemCard>
              </Pressable>
            )
          })
        )}
      </Screen>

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
      {modal?.kind === "ledger" && <AccountLedger account={modal.account} transactions={transactions} onClose={() => setModal(null)} />}
      {modal?.kind === "statement" && <StatementForm accounts={accounts} accountId={modal.account.id} onClose={() => setModal(null)} />}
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
  bill: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 12, paddingLeft: 12, paddingRight: 6, paddingVertical: 6, borderRadius: RADIUS.control },
  billText: { fontSize: 12, flexShrink: 1 },
  pay: { minHeight: 34, paddingHorizontal: 14, borderRadius: 6, justifyContent: "center" },
  payText: { fontSize: 12, fontWeight: "500" },
  action: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: RADIUS.control },
  actionText: { fontSize: 16, fontWeight: "500" },
})
