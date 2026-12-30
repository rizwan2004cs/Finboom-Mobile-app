// Where this period's money went (or came from), by category. Collapsed until asked for, as on the website.

import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { ChevronDown } from "lucide-react-native"
import { CategoryIcon } from "@/components/category-icon"
import { Segmented } from "@/components/ui/field"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Progress } from "@/components/ui/progress"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants"
import { isAccountMovement } from "@/lib/finance/accounts"
import type { Transaction } from "@/lib/types"

const INFO = {
  expense: new Map<string, { label: string; icon: string }>(EXPENSE_CATEGORIES.map((c) => [c.id, c])),
  income: new Map<string, { label: string; icon: string }>(INCOME_CATEGORIES.map((c) => [c.id, c])),
}

export function CategoryInsights({ transactions, period }: { transactions: Transaction[]; period: string }) {
  const t = useTheme()
  const { formatCompact } = useCurrency()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<"expense" | "income">("expense")

  const real = transactions.filter((x) => !isAccountMovement(x))
  if (real.length === 0) return null
  const has = (type: string) => real.some((x) => x.type === type)
  const view = has(picked) ? picked : picked === "expense" ? "income" : "expense"
  const sums = new Map<string, number>()
  for (const x of real) if (x.type === view) sums.set(x.category, (sums.get(x.category) ?? 0) + Number(x.amount))
  const total = [...sums.values()].reduce((a, b) => a + b, 0)

  return (
    <GlassCard padding={16}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.head} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: t.ink }]}>Insights</Text>
          <Text style={[styles.small, { color: t.inkFaint }]}>By category · {period}</Text>
        </View>
        <View style={open && styles.flipped}><ChevronDown size={18} color={t.inkFaint} /></View>
      </Pressable>
      {open && (
        <View style={styles.body}>
          {has("expense") && has("income") && (
            <Segmented options={[{ value: "expense", label: "Expenses" }, { value: "income", label: "Income" }]} value={view} onChange={setPicked} />
          )}
          {[...sums].sort((a, b) => b[1] - a[1]).map(([id, value]) => (
            <View key={id} style={styles.row}>
              <CategoryIcon name={INFO[view].get(id)?.icon} color={t.ink} />
              <View style={styles.flex}>
                <View style={styles.line}>
                  <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{INFO[view].get(id)?.label ?? id}</Text>
                  <Text style={[styles.name, { color: t.ink }]}>{formatCompact(value)} <Text style={[styles.small, { color: t.inkFaint }]}>{total ? Math.round((value / total) * 100) : 0}%</Text></Text>
                </View>
                <Progress pct={total ? (value / total) * 100 : 0} />
              </View>
            </View>
          ))}
        </View>
      )}
    </GlassCard>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  flipped: { transform: [{ rotate: "180deg" }] },
  title: { fontSize: 14, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 17, fontWeight: "400" },
  body: { gap: 14, marginTop: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  line: { flexDirection: "row", justifyContent: "space-between", gap: 10, marginBottom: 6 },
  name: { fontSize: 13, fontWeight: "500", flexShrink: 1 },
})
