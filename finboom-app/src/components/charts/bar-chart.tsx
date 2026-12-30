// Horizontal bar chart (RN views) for category breakdowns like spending. Each
// bar is scaled to the largest value in the set.

import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"

export interface BarDatum {
  label: string
  value: number
  display: string
  color?: string
}

export function BarChart({ data }: { data: BarDatum[] }) {
  const t = useTheme()
  const max = data.reduce((m, d) => Math.max(m, d.value), 0) || 1
  return (
    <View style={styles.wrap}>
      {data.map((d, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.head}>
            <Text style={[styles.label, { color: t.ink }]} numberOfLines={1}>{d.label}</Text>
            <Text style={[styles.value, { color: t.inkMuted }]}>{d.display}</Text>
          </View>
          <View style={[styles.track, { backgroundColor: t.wash }]}>
            <View
              style={[
                styles.fill,
                { width: d.value > 0 ? `${Math.max(2, (d.value / max) * 100)}%` : 0, backgroundColor: d.color ?? t.ink },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { gap: 6 },
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 13, fontWeight: "500", flex: 1 },
  value: { fontSize: 13, fontWeight: "500" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
})
