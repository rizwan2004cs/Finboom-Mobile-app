// Every entry on one account, newest first, with the balance after each. Same rows as the website's ledger.

import { StyleSheet, View } from "react-native"
import { Sheet } from "@/components/ui/sheet"
import { Text } from "@/components/ui/text"
import { useCurrency } from "@/hooks/use-currency"
import { formatDay } from "@/lib/calendar"
import { accountLedger, formatLedgerBalance, isCreditCard } from "@/lib/finance/accounts"
import { useTheme } from "@/theme"
import type { Account, Transaction } from "@/lib/types"

export function AccountLedger({ account, transactions, onClose }: { account: Account; transactions: Transaction[]; onClose: () => void }) {
  const t = useTheme()
  const { formatCurrency } = useCurrency()
  const card = isCreditCard(account)
  const rows = accountLedger(account, transactions)
  return (
    <Sheet visible onClose={onClose} title={account.name}>
      {rows.length === 0 && <Text style={[styles.empty, { color: t.inkFaint }]}>No transactions yet. Tag one with this account and it shows up here.</Text>}
      {rows.map(({ transaction: x, balanceAfter }) => (
        <View key={x.id} style={[styles.row, { borderBottomColor: t.border }]}>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{x.description || x.category}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>{formatDay(x.date)}</Text>
          </View>
          <View style={styles.right}>
            <Text style={[styles.name, { color: x.type === "income" ? t.positive : t.ink }]}>{x.type === "income" ? "+" : "−"}{formatCurrency(Number(x.amount))}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>{formatLedgerBalance(card, balanceAfter, formatCurrency)}</Text>
          </View>
        </View>
      ))}
      <View style={styles.row}>
        <Text style={[styles.small, styles.flex, { color: t.inkFaint }]}>Opening {card ? "outstanding" : "balance"} ({formatDay(account.opening_date)})</Text>
        <Text style={[styles.small, { color: t.inkFaint }]}>{formatLedgerBalance(card, Number(account.opening_balance), formatCurrency)}</Text>
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  empty: { fontSize: 14, textAlign: "center", padding: 24 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "transparent" },
  flex: { flex: 1, minWidth: 0 },
  right: { alignItems: "flex-end" },
  name: { fontSize: 14, fontWeight: "500" },
  small: { fontSize: 12, lineHeight: 17 },
})
