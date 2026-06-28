// Small labelled value used across summary cards.

import { View, Text, StyleSheet } from "react-native"
import { useTheme } from "@/theme"

export function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string
  value: string
  tone?: "default" | "positive" | "negative"
}) {
  const t = useTheme()
  const color = tone === "positive" ? t.positive : tone === "negative" ? t.negative : t.ink
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: t.inkMuted }]}>{label}</Text>
      <Text style={[styles.value, { color }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { fontSize: 12, fontWeight: "500" },
  value: { fontSize: 20, fontWeight: "700", letterSpacing: -0.4 },
})
