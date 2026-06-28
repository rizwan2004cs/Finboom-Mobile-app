// Full-bleed mesh gradient backdrop, matching the web app's `.mesh-bg` (a base
// diagonal gradient with soft colored blobs). Purely decorative.

import { View, StyleSheet } from "react-native"
import { LinearGradient } from "expo-linear-gradient"
import { useTheme } from "@/theme"

export function MeshBackground() {
  const t = useTheme()
  const dark = t.scheme === "dark"
  const base: [string, string, string] = dark
    ? ["#0a0a0a", "#111113", "#0d0d0f"]
    : ["#e8eaf0", "#f0eef5", "#eaf4f0"]

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={base}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.blob,
          {
            top: -120,
            left: -80,
            backgroundColor: dark ? "rgba(80,110,255,0.10)" : "rgba(120,150,255,0.22)",
          },
        ]}
      />
      <View
        style={[
          styles.blob,
          {
            top: 80,
            right: -110,
            backgroundColor: dark ? "rgba(120,80,255,0.08)" : "rgba(180,140,255,0.18)",
          },
        ]}
      />
      <View
        style={[
          styles.blob,
          {
            bottom: -140,
            left: -40,
            backgroundColor: dark ? "rgba(40,160,140,0.08)" : "rgba(140,220,200,0.20)",
          },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  blob: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 200,
    opacity: 0.9,
  },
})
