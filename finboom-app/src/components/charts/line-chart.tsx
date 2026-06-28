// Minimal line + area chart on react-native-svg for trends (e.g. net worth over
// snapshots). Auto-scales to the data range and the available width.

import { View, StyleSheet, useWindowDimensions } from "react-native"
import Svg, { Path, Circle, Defs, LinearGradient, Stop } from "react-native-svg"
import { useTheme } from "@/theme"

export function LineChart({
  data,
  height = 140,
  color,
  width,
}: {
  data: number[]
  height?: number
  color?: string
  width?: number
}) {
  const t = useTheme()
  const win = useWindowDimensions()
  const w = width ?? win.width - 32 - 32 // screen padding + card padding
  const stroke = color ?? t.accent
  const pad = 8

  if (data.length < 2) {
    return <View style={{ height }} />
  }

  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const innerH = height - pad * 2
  const stepX = (w - pad * 2) / (data.length - 1)

  const points = data.map((v, i) => {
    const x = pad + i * stepX
    const y = pad + innerH - ((v - min) / range) * innerH
    return { x, y }
  })

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")
  const area = `${line} L${points[points.length - 1].x.toFixed(1)},${height - pad} L${points[0].x.toFixed(1)},${height - pad} Z`

  return (
    <View style={styles.wrap}>
      <Svg width={w} height={height}>
        <Defs>
          <LinearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity={0.28} />
            <Stop offset="1" stopColor={stroke} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={area} fill="url(#areaFill)" />
        <Path d={line} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        <Circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r={4}
          fill={stroke}
        />
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center" },
})
