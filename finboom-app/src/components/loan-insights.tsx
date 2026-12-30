// Under the loan totals: how heavy the EMIs are against income, and which loan to clear first.

import { StyleSheet, View } from "react-native"
import { GlassCard } from "@/components/ui/glass-card"
import { Progress } from "@/components/ui/progress"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { loanInsights } from "@/lib/finance/loan-insights"
import type { Liability, Transaction } from "@/lib/types"

export function LoanInsights({ liabilities, transactions }: { liabilities: Liability[]; transactions: Transaction[] }) {
  const t = useTheme()
  const { formatCompact } = useCurrency()
  if (liabilities.length === 0) return null
  const { ratio, emi, monthlyIncome, payoff, level } = loanInsights(liabilities, transactions)
  const color = level === "Stretched" ? t.negative : level === "Manageable" ? t.accent : t.positive
  return (
    <>
      {ratio !== null && (
        <GlassCard padding={16}>
          <View style={styles.line}>
            <Text style={[styles.small, { color: t.inkFaint }]}>EMI-to-income</Text>
            <Text style={[styles.small, styles.bold, { color }]}>{level}</Text>
          </View>
          <Text style={[styles.ratio, { color: t.ink }]}>{ratio.toFixed(0)}%</Text>
          <Text style={[styles.small, styles.gap, { color: t.inkFaint }]}>{formatCompact(emi)}/mo of ~{formatCompact(Math.round(monthlyIncome))} income</Text>
          <Progress pct={ratio} color={color} />
          <Text style={[styles.small, styles.top, { color: t.inkFaint }]}>
            Lenders generally prefer total EMIs under 40% of income. {ratio > 40 ? "Consider prepaying or refinancing to free up cash flow." : "You have room for new goals or investments."}
          </Text>
        </GlassCard>
      )}
      {payoff.length >= 2 && (
        <GlassCard padding={16}>
          <Text style={[styles.title, { color: t.ink }]}>Smart payoff order</Text>
          <Text style={[styles.small, { color: t.inkFaint }]}>Clear the highest interest rate first to save the most on interest.</Text>
          {payoff.slice(0, 4).map((l, i) => (
            <View key={l.id} style={[styles.line, styles.top]}>
              <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{i + 1}. {l.name}</Text>
              <Text style={[styles.small, styles.bold, { color: i === 0 ? t.accent : t.ink }]}>{i === 0 ? "Pay first · " : ""}{Number(l.interest_rate)}%</Text>
            </View>
          ))}
        </GlassCard>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { fontSize: 14, fontWeight: "600" },
  name: { fontSize: 14, flex: 1 },
  small: { fontSize: 12, lineHeight: 17 },
  bold: { fontWeight: "600" },
  ratio: { fontSize: 24, fontWeight: "700", marginTop: 2 },
  gap: { marginBottom: 10 },
  top: { marginTop: 10 },
})
