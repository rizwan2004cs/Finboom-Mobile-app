// A labelled figure. The label is the website's eyebrow (mono, 11px, uppercase, tracked, ink-44); the
// figure is mono and leads.

import { View, StyleSheet } from "react-native"
import { useTheme } from "@/theme"
import { Text } from "@/components/ui/text"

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
      <Text mono style={[styles.label, { color: t.inkFaint }]}>{label.toUpperCase()}</Text>
      <Text mono style={[styles.value, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { fontSize: 11, letterSpacing: 0.9 },
  value: { fontSize: 20, fontWeight: "600", letterSpacing: -0.3 },
})
