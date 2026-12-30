// Donut with its legend beside it, the way the website lays out its dashboard charts. Touch a slice or its
// legend row to read the value in the middle; touch it again, or the hole, to clear.

import { useState } from "react"
import { View, StyleSheet } from "react-native"
import Svg, { Circle, G } from "react-native-svg"
import * as Haptics from "expo-haptics"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { sliceAt } from "@/lib/finance/chart-hit"
import { useTheme } from "@/theme"

const SIZE = 124
const STROKE = 26
const R = (SIZE - STROKE) / 2
const CIRC = 2 * Math.PI * R

export interface DonutRow {
  name: string
  value: number
  /** Shown beside the name in the legend. */
  label: string
  color: string
}

export function DonutLegend({ rows, format, limit }: {
  rows: DonutRow[]
  format: (value: number) => string
  /** Show only this many legend rows, with a "+N more" line. */
  limit?: number
}) {
  const t = useTheme()
  const [picked, setPicked] = useState<string | null>(null)
  const total = rows.reduce((s, r) => s + Math.max(0, r.value), 0)
  const selected = rows.find((r) => r.name === picked)
  // A slice outside the short legend still needs its name on screen while it is selected.
  const listed = rows.filter((r, i) => limit === undefined || i < limit || r === selected)
  const more = rows.length - listed.length

  const pick = (name: string | null) => {
    Haptics.selectionAsync().catch(() => {})
    setPicked(name === picked ? null : name)
  }

  let offset = 0
  const slices = rows.filter((r) => r.value > 0 && total > 0).map((r) => {
    const len = (r.value / total) * CIRC
    // A hairline gap between slices, dropped when a slice is too thin to spare it.
    const drawn = len < CIRC && len > 4 ? len - 1.5 : len
    const slice = (
      <Circle
        key={r.name} cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={r.color} strokeWidth={STROKE}
        strokeDasharray={`${drawn} ${CIRC - drawn}`} strokeDashoffset={-offset}
        opacity={selected && selected !== r ? 0.3 : 1}
      />
    )
    offset += len
    return slice
  })

  return (
    <View style={styles.row}>
      <View
        style={styles.donut}
        onStartShouldSetResponder={() => true}
        onResponderRelease={(e) => {
          const { locationX, locationY } = e.nativeEvent
          const i = sliceAt(locationX, locationY, rows.map((r) => r.value), SIZE, STROKE)
          if (i !== null) pick(rows[i].name)
          else setPicked(null)
        }}
      >
        <View pointerEvents="none" style={styles.donut}>
          <Svg width={SIZE} height={SIZE}>
            <G rotation={-90} origin={`${SIZE / 2}, ${SIZE / 2}`}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={t.glass} strokeWidth={STROKE} fill="none" />
              {slices}
            </G>
          </Svg>
          {selected && (
            <View style={styles.center}>
              <Text style={[styles.value, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{format(selected.value)}</Text>
              <Text style={[styles.share, { color: t.inkFaint }]}>{((selected.value / total) * 100).toFixed(1)}%</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.legend}>
        {listed.map((r) => (
          <Pressable
            key={r.name} onPress={() => pick(r.name)} hitSlop={{ top: 5, bottom: 5 }}
            style={[styles.legendRow, selected && selected !== r ? styles.dim : null]}
            accessibilityRole="button" accessibilityState={{ selected: selected === r }}
            accessibilityLabel={`${r.name}, ${format(r.value)}`}
          >
            <View style={[styles.dot, { backgroundColor: r.color }]} />
            <Text style={[styles.name, { color: selected === r ? t.ink : t.inkFaint }]} numberOfLines={1}>{r.name}</Text>
            <Text style={[styles.label, { color: t.ink }]}>{r.label}</Text>
          </Pressable>
        ))}
        {more > 0 && <Text style={[styles.more, { color: t.inkFaint }]}>+{more} more categories</Text>}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 20, marginTop: 18 },
  donut: { width: SIZE, height: SIZE },
  center: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: STROKE + 3 },
  value: { fontSize: 13, fontWeight: "600" },
  share: { fontSize: 11, marginTop: 1 },
  legend: { flex: 1, gap: 10 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dim: { opacity: 0.45 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  name: { flex: 1, fontSize: 12 },
  label: { fontSize: 12, fontWeight: "500" },
  more: { fontSize: 12, lineHeight: 17 },
})
