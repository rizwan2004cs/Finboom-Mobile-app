// Line chart for trends (e.g. net worth over snapshots), scaled to its data and the available width.
// Touch it, or slide a finger along it, to read a point: the website shows the same box on hover.

import { useState } from "react"
import { View, StyleSheet, useWindowDimensions, type GestureResponderEvent } from "react-native"
import Svg, { Path, Circle, Line } from "react-native-svg"
import * as Haptics from "expo-haptics"
import { Text } from "@/components/ui/text"
import { nearestPoint } from "@/lib/finance/chart-hit"
import { useTheme } from "@/theme"

const PAD = 8
const TIP_W = 132
const TIP_H = 46

export interface LinePoint {
  value: number
  /** What the box calls this point, e.g. its date. */
  label: string
}

export function LineChart({ data, format, height = 140, color }: {
  data: LinePoint[]
  format: (value: number) => string
  height?: number
  color?: string
}) {
  const t = useTheme()
  const win = useWindowDimensions()
  const [w, setW] = useState(win.width - 32 - 40) // first guess; the real width arrives with onLayout
  const [picked, setPicked] = useState<{ key: string; index: number } | null>(null)
  const stroke = color ?? t.accent

  if (data.length < 2) return <View style={{ height }} />

  const values = data.map((d) => d.value)
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const innerH = height - PAD * 2
  const stepX = (w - PAD * 2) / (data.length - 1)
  const points = values.map((v, i) => ({ x: PAD + i * stepX, y: PAD + innerH - ((v - min) / range) * innerH }))
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")
  const last = points[points.length - 1]

  // A pick belongs to the series it was made on; another period or series starts clean.
  const key = `${data.length}:${data[0].label}:${values.join()}`
  const index = picked?.key === key ? picked.index : null
  const at = index === null ? null : points[index]

  const pick = (e: GestureResponderEvent) => {
    const next = nearestPoint(e.nativeEvent.locationX, data.length, w, PAD)
    if (next === index) return
    Haptics.selectionAsync().catch(() => {})
    setPicked({ key, index: next })
  }

  return (
    <View
      style={{ height }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={pick}
      onResponderMove={pick}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Trend chart"
      accessibilityValue={{ text: `${data[index ?? data.length - 1].label}, ${format(values[index ?? data.length - 1])}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const from = index ?? data.length - 1
        const next = from + (e.nativeEvent.actionName === "increment" ? 1 : -1)
        if (next >= 0 && next < data.length) setPicked({ key, index: next })
      }}
    >
      {/* Touches must land on the wrapper, so their position is measured from its left edge. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={w} height={height}>
          {at && <Line x1={at.x} x2={at.x} y1={0} y2={height} stroke={t.inkFaint} strokeWidth={1} strokeDasharray="3 3" />}
          <Path d={line} stroke={stroke} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {at
            ? <Circle cx={at.x} cy={at.y} r={5} fill={stroke} stroke={t.surface} strokeWidth={2} />
            : <Circle cx={last.x} cy={last.y} r={4} fill={stroke} />}
        </Svg>
        {at && index !== null && (
          <View
            style={[styles.tip, {
              backgroundColor: t.surface,
              borderColor: t.border,
              left: at.x + 12 + TIP_W <= w ? at.x + 12 : Math.max(0, at.x - 12 - TIP_W),
              top: Math.min(height - TIP_H, Math.max(0, at.y - TIP_H / 2)),
            }]}
          >
            <Text style={[styles.tipLabel, { color: t.inkFaint }]} numberOfLines={1}>{data[index].label}</Text>
            <Text style={[styles.tipValue, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{format(values[index])}</Text>
          </View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  tip: { position: "absolute", width: TIP_W, height: TIP_H, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, justifyContent: "center" },
  tipLabel: { fontSize: 11 },
  tipValue: { fontSize: 14, fontWeight: "600" },
})
