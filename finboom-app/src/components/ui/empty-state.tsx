// Reusable empty-state block for list screens.

import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import type { LucideIcon } from "lucide-react-native"

export function EmptyState({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: LucideIcon
  title: string
  subtitle?: string
}) {
  const t = useTheme()
  return (
    <View style={styles.wrap}>
      <Icon size={40} color={t.inkFaint} strokeWidth={1.4} />
      <Text style={[styles.title, { color: t.ink }]}>{title}</Text>
      {subtitle && <Text style={[styles.subtitle, { color: t.inkMuted }]}>{subtitle}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 48 },
  title: { fontSize: 16, fontWeight: "700" },
  subtitle: { fontSize: 13, textAlign: "center", maxWidth: 260 },
})
