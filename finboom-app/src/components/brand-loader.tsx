// The website's logo loader: the "F" tile, the name and three pulsing dots. Covers sign-in and account
// setup; during launch the phone's splash is still on top (see hide-splash.tsx).

import { StyleSheet, View } from "react-native"
import { Breathe } from "@/components/ui/skeleton"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"

/** `overlay` covers whatever is mounted underneath instead of replacing it. */
export function BrandLoader({ overlay = false }: { overlay?: boolean }) {
  const t = useTheme()
  const dark = t.scheme === "dark"
  return (
    <View
      style={[overlay ? StyleSheet.absoluteFill : styles.fill, styles.center, { backgroundColor: t.canvas }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading FinBoom"
    >
      <View style={[styles.tile, { backgroundColor: dark ? t.ink : t.surface, borderColor: t.border }]}>
        <Text style={[styles.letter, { color: dark ? t.canvas : t.ink }]}>F</Text>
        <View style={[styles.dot, { backgroundColor: t.positive }]} />
      </View>
      <Text style={[styles.name, { color: t.ink }]}>FinBoom</Text>
      <View style={styles.pulse}>
        {[0, 150, 300].map((delay) => (
          <Breathe key={delay} delay={delay} style={[styles.pulseDot, { backgroundColor: t.inkFaint }]} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", gap: 24 },
  tile: { width: 96, height: 96, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  letter: { fontSize: 58, lineHeight: 70, fontWeight: "700", letterSpacing: -2 },
  dot: { position: "absolute", top: -6, right: -6, width: 24, height: 24, borderRadius: 12 },
  // Fixed width: Android keeps the width measured before the font loaded and would cut the last letter.
  name: { width: 160, textAlign: "center", fontSize: 18, fontWeight: "600", letterSpacing: 0.4 },
  pulse: { flexDirection: "row", gap: 6 },
  pulseDot: { width: 6, height: 6, borderRadius: 3 },
})
