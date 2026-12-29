// Cash, bank and credit-card accounts with live balances. Read-only for now: it mirrors the
// website's Cash & Bank page so the app's net worth and card dues match. Balances come from the
// shared finance helpers, so the numbers are identical to the website's.

import { View, Text, StyleSheet, RefreshControl } from "react-native"
import { Landmark } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useOffline } from "@/providers/offline-provider"
import { useCurrency } from "@/hooks/use-currency"
import { accountBalance, cashAndBankAccounts, formatLedgerBalance, isCreditCard, summarizeCards } from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

const dueText = (days: number | null) =>
  days === null ? "" : days === 0 ? "due today" : days > 0 ? `due in ${days}d` : `${-days}d overdue`

export default function AccountsScreen() {
  const t = useTheme()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const { triggerSync, status } = useOffline()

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

  return (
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
          subtitle="Add your cash, bank accounts and credit cards on the website. They will appear here."
        />
      ) : (
        <>
          <GlassCard elevated>
            <Text style={[styles.label, { color: t.inkMuted }]}>Cash &amp; bank</Text>
            <Text style={[styles.total, { color: t.ink }]}>{formatCompact(cashBankTotal)}</Text>
          </GlassCard>

          {cashBank.map((a) => {
            const balance = accountBalance(a, transactions)
            return (
              <GlassCard key={a.id} padding={16}>
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{a.name}</Text>
                    <Text style={[styles.meta, { color: t.inkMuted }]}>{a.type === "cash" ? "Cash" : "Bank"}</Text>
                  </View>
                  <Text style={[styles.value, { color: balance < 0 ? t.negative : t.ink }]}>
                    {formatLedgerBalance(false, balance, formatCompact)}
                  </Text>
                </View>
              </GlassCard>
            )
          })}

          {cards.length > 0 && (
            <>
              <GlassCard elevated>
                <Text style={[styles.label, { color: t.inkMuted }]}>Credit card dues</Text>
                <Text style={[styles.total, { color: t.negative }]}>{formatCompact(totalOutstanding)}</Text>
              </GlassCard>
              {cards.map((c) => (
                <GlassCard key={c.account.id} padding={16}>
                  <View style={styles.row}>
                    <View style={styles.rowLeft}>
                      <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{c.account.name}</Text>
                      <Text style={[styles.meta, { color: t.inkMuted }]}>
                        {[
                          c.available !== null ? `${formatCompact(c.available)} available` : null,
                          c.outstanding > 0 ? dueText(c.daysToDue) : null,
                        ].filter(Boolean).join(" · ") || "Credit card"}
                      </Text>
                    </View>
                    <Text style={[styles.value, { color: c.outstanding > 0 ? t.negative : t.ink }]}>
                      {formatLedgerBalance(isCreditCard(c.account), c.balance, formatCompact)}
                    </Text>
                  </View>
                </GlassCard>
              ))}
            </>
          )}
        </>
      )}
    </Screen>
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
})
