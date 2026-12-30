// One entry (a transaction, holding, loan...) as the website draws it: its own hairline card with an icon,
// title and details on the left, the amount on the right, then edit and delete buttons.

import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { Pencil, Trash2, type LucideIcon } from "lucide-react-native"
import { RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"

export interface ItemDetail {
  Icon?: LucideIcon
  text: string
  color?: string
}

export function ItemCard({
  icon, title, details = [], value, valueColor, subValue, onEdit, onDelete, children,
}: {
  icon: ReactNode
  title: string
  details?: ItemDetail[]
  value: string
  valueColor?: string
  subValue?: string
  onEdit?: () => void
  onDelete?: () => void
  children?: ReactNode
}) {
  const t = useTheme()
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={styles.row}>
        <View style={styles.icon}>{icon}</View>
        <View style={styles.body}>
          <Text style={[styles.title, { color: t.ink }]} numberOfLines={2}>{title}</Text>
          {details.map((d, i) => (
            <View key={i} style={styles.detail}>
              {d.Icon && <d.Icon size={12} color={d.color ?? t.inkFaint} strokeWidth={1.7} />}
              <Text style={[styles.detailText, { color: d.color ?? t.inkFaint }]} numberOfLines={1}>{d.text}</Text>
            </View>
          ))}
        </View>
        <View style={styles.amount}>
          <Text style={[styles.value, { color: valueColor ?? t.ink }]}>{value}</Text>
          {subValue ? <Text style={[styles.detailText, { color: t.inkFaint }]}>{subValue}</Text> : null}
        </View>
        {(onEdit || onDelete) && (
          <View style={styles.actions}>
            {onEdit && (
              <Pressable onPress={onEdit} hitSlop={{ top: 12, bottom: 12, left: 6, right: 3 }} style={styles.action} accessibilityRole="button" accessibilityLabel={`Edit ${title}`}>
                <Pencil size={15} color={t.inkFaint} strokeWidth={1.7} />
              </Pressable>
            )}
            {onDelete && (
              <Pressable onPress={onDelete} hitSlop={{ top: 12, bottom: 12, left: 3, right: 8 }} style={styles.action} accessibilityRole="button" accessibilityLabel={`Delete ${title}`}>
                <Trash2 size={15} color={t.inkFaint} strokeWidth={1.7} />
              </Pressable>
            )}
          </View>
        )}
      </View>
      {children}
    </View>
  )
}

/** A small stat card, used three (or two) to a row under the page heading. */
export function StatCard({ label, value, sub, Icon }: { label: string; value: string; sub?: string; Icon?: LucideIcon }) {
  const t = useTheme()
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={styles.statHead}>
        {Icon && <Icon size={13} color={t.inkMuted} strokeWidth={1.8} />}
        <Text style={[styles.statLabel, { color: t.inkFaint }]} numberOfLines={1}>{label.toUpperCase()}</Text>
      </View>
      <Text style={[styles.statValue, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {sub ? <Text style={[styles.statSub, { color: t.inkFaint }]} numberOfLines={2}>{sub}</Text> : null}
    </View>
  )
}

export function StatRow({ children }: { children: ReactNode }) {
  return <View style={styles.statRow}>{children}</View>
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: RADIUS.card, padding: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  icon: { width: 32, height: 40, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontSize: 14, fontWeight: "500", lineHeight: 19 },
  detail: { flexDirection: "row", alignItems: "center", gap: 4 },
  detailText: { fontSize: 12, lineHeight: 17, flexShrink: 1 },
  amount: { alignItems: "flex-end" },
  value: { fontSize: 15, fontWeight: "600" },
  actions: { flexDirection: "row", gap: 2 },
  action: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  statRow: { flexDirection: "row", gap: 10 },
  stat: { flex: 1, borderWidth: 1, borderRadius: RADIUS.card, padding: 12, gap: 3 },
  statHead: { flexDirection: "row", alignItems: "center", gap: 5 },
  statLabel: { fontSize: 10, letterSpacing: 0.5, flexShrink: 1 },
  statValue: { fontSize: 18, fontWeight: "700" },
  statSub: { fontSize: 10, lineHeight: 14 },
})
