// Calculators index — lists every public tool from the registry. Tapping a tool
// opens its detail/calculator screen. Mirrors the web /tools grid.

import { Text, StyleSheet, Pressable } from "react-native"
import { useRouter } from "expo-router"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { useTheme } from "@/theme"
import { TOOLS } from "@/lib/tools"

export default function ToolsScreen() {
  const t = useTheme()
  const router = useRouter()

  return (
    <Screen title="Calculators" onBack={() => router.back()}>
      {TOOLS.map((tool) => (
        <Pressable key={tool.slug} onPress={() => router.push(`/tools/${tool.slug}`)}>
          <GlassCard padding={16}>
            <Text style={[styles.title, { color: t.ink }]}>{tool.title}</Text>
            <Text style={[styles.tagline, { color: t.inkMuted }]}>{tool.tagline}</Text>
          </GlassCard>
        </Pressable>
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: "700" },
  tagline: { fontSize: 13, marginTop: 3 },
})
