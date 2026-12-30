import { StyleSheet, View } from "react-native"
import { useTheme } from "@/theme"

/** A thin progress bar; ink unless a status colour is given. */
export function Progress({ pct, color, height = 6 }: { pct: number; color?: string; height?: number }) {
  const t = useTheme()
  return (
    <View style={[styles.track, { height, backgroundColor: t.wash }]}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color ?? t.ink }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { borderRadius: 99, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 99 },
})
