// How the money is spread across equity, debt, gold and so on, with a warning when it leans too far one way.

import { StyleSheet, View } from "react-native"
import { ShieldCheck, TriangleAlert } from "lucide-react-native"
import { GlassCard } from "@/components/ui/glass-card"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { CHART_SERIES, CHART_SERIES_DARK } from "@/lib/chart-palette"
import { computeConcentration, computeMacroAllocation, MACRO_COLORS } from "@/lib/finance/portfolio"
import type { Asset } from "@/lib/types"

export function PortfolioAnalytics({ assets }: { assets: Asset[] }) {
  const t = useTheme()
  const { total, diversificationScore, warnings } = computeConcentration(assets)
  if (total <= 0) return null
  const parts = computeMacroAllocation(assets).map((m) => {
    const light = MACRO_COLORS[m.bucket]
    return { ...m, color: t.scheme === "dark" ? CHART_SERIES_DARK[(CHART_SERIES as readonly string[]).indexOf(light)] ?? light : light }
  })
  return (
    <GlassCard padding={16}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: t.ink }]}>Portfolio analysis</Text>
        <Text style={[styles.small, { color: t.inkFaint }]}>Diversification {diversificationScore}/100</Text>
      </View>
      <View style={styles.bar}>{parts.map((m) => <View key={m.bucket} style={{ flex: m.pct, backgroundColor: m.color }} />)}</View>
      <View style={styles.legend}>
        {parts.map((m) => (
          <View key={m.bucket} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: m.color }]} />
            <Text style={[styles.small, { color: t.inkMuted }]}>{m.label} {m.pct.toFixed(0)}%</Text>
          </View>
        ))}
      </View>
      {(warnings.length ? warnings : ["Well diversified across asset classes: nice work."]).map((w) => (
        <View key={w} style={styles.note}>
          {warnings.length ? <TriangleAlert size={14} color={t.accent} /> : <ShieldCheck size={14} color={t.positive} />}
          <Text style={[styles.small, styles.flex, { color: t.inkMuted }]}>{w}</Text>
        </View>
      ))}
    </GlassCard>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 },
  title: { fontSize: 14, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 17 },
  bar: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", gap: 1.5 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 4, marginTop: 10 },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  note: { flexDirection: "row", gap: 8, marginTop: 10 },
})
