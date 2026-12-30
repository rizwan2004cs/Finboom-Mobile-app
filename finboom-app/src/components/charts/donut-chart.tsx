// Donut/pie chart built on react-native-svg. Renders proportional arcs from a
// list of {value, color} slices, with an optional center label.

import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import Svg, { Circle, G } from "react-native-svg"
import { useTheme } from "@/theme"

export interface DonutSlice {
  value: number
  color: string
  label?: string
}

export function DonutChart({
  data,
  size = 160,
  strokeWidth = 22,
  centerLabel,
  centerSub,
}: {
  data: DonutSlice[]
  size?: number
  strokeWidth?: number
  centerLabel?: string
  centerSub?: string
}) {
  const t = useTheme()
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0)
  const r = (size - strokeWidth) / 2
  const cx = size / 2
  const cy = size / 2
  const circ = 2 * Math.PI * r

  let offset = 0
  const segments = total > 0
    ? data
        .filter((d) => d.value > 0)
        .map((d, i) => {
          const frac = d.value / total
          const len = frac * circ
          // A hairline gap between slices, dropped when a slice is too thin to spare it.
          const drawn = frac < 1 && len > 4 ? len - 1.5 : len
          const seg = (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              stroke={d.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${drawn} ${circ - drawn}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
              fill="none"
            />
          )
          offset += len
          return seg
        })
    : null

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <G rotation={-90} origin={`${cx}, ${cy}`}>
          <Circle cx={cx} cy={cy} r={r} stroke={t.glass} strokeWidth={strokeWidth} fill="none" />
          {segments}
        </G>
      </Svg>
      {(centerLabel || centerSub) && (
        <View style={styles.center} pointerEvents="none">
          {centerLabel && <Text style={[styles.centerLabel, { color: t.ink }]}>{centerLabel}</Text>}
          {centerSub && <Text style={[styles.centerSub, { color: t.inkMuted }]}>{centerSub}</Text>}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center" },
  center: { position: "absolute", alignItems: "center" },
  centerLabel: { fontSize: 18, fontWeight: "800", letterSpacing: -0.4 },
  centerSub: { fontSize: 11, marginTop: 1 },
})
