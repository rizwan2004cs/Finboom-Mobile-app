// Calculator detail. Renders the live interactive calculator (lib/finance/
// calculators) plus the tool's intro + FAQs from the registry.

import { goBack } from "@/lib/go-back"
import { StyleSheet, View } from "react-native"
import { Text } from "@/components/ui/text"
import { useRouter, useLocalSearchParams } from "expo-router"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Calculator } from "lucide-react-native"
import { useTheme } from "@/theme"
import { getTool } from "@/lib/tools"
import { CalculatorWidget } from "@/components/calculators"

export default function ToolDetailScreen() {
  const t = useTheme()
  const router = useRouter()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const tool = slug ? getTool(slug) : undefined

  if (!tool) {
    return (
      <Screen title="Calculator" onBack={goBack}>
        <EmptyState icon={Calculator} title="Not found" subtitle="This calculator doesn't exist." />
      </Screen>
    )
  }

  return (
    <Screen title={tool.title} onBack={goBack}>
      <CalculatorWidget slug={tool.slug} />
      <GlassCard>
        <Text style={[styles.intro, { color: t.ink }]}>{tool.intro}</Text>
      </GlassCard>
      {tool.faqs.map((faq, i) => (
        <GlassCard key={i} padding={16}>
          <Text style={[styles.q, { color: t.ink }]}>{faq.q}</Text>
          <Text style={[styles.a, { color: t.inkMuted }]}>{faq.a}</Text>
        </GlassCard>
      ))}
      <View />
    </Screen>
  )
}

const styles = StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 21 },
  q: { fontSize: 14, fontWeight: "700" },
  a: { fontSize: 13, lineHeight: 19, marginTop: 5 },
})
