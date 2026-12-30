// Shared pieces of the two Parties screens: one lent/repaid entry, and the filter chips.

import { ScrollView, StyleSheet, View } from "react-native"
import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight } from "lucide-react-native"
import { ItemCard } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { isEntryOpen } from "@/lib/finance/parties"
import type { PartyTransaction } from "@/lib/types"

export const ENTRY = {
  lent: { label: "Gave", Icon: ArrowUpRight },
  received_back: { label: "Received Back", Icon: ArrowDownLeft },
  borrowed: { label: "Borrowed", Icon: ArrowDownRight },
  paid_back: { label: "Paid Back", Icon: ArrowUpLeft },
} as const

export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })

export function PartyEntryCard({ entry, name, outstanding, onDelete }: {
  entry: PartyTransaction
  /** Shown as the title; without it the entry type is the title. */
  name?: string
  outstanding: Map<string, number>
  onDelete: () => void
}) {
  const t = useTheme()
  const { formatCompact } = useCurrency()
  const { label, Icon } = ENTRY[entry.type]
  const out = entry.type === "lent" || entry.type === "paid_back"
  const overdue = !!entry.due_date && entry.due_date < todayLocalISO() && isEntryOpen(entry, outstanding)
  return (
    <ItemCard
      icon={<Icon size={18} color={t.ink} strokeWidth={1.7} />}
      title={name ?? label}
      details={[
        { text: name ? `${label} · ${shortDate(entry.date)}` : shortDate(entry.date) },
        ...(entry.due_date ? [{ text: `${overdue ? "Overdue" : "Due"} · ${shortDate(entry.due_date)}`, color: overdue ? t.negative : undefined }] : []),
        ...(entry.notes ? [{ text: entry.notes }] : []),
      ]}
      value={`${out ? "−" : "+"}${formatCompact(Number(entry.amount))}`}
      valueColor={out ? t.ink : t.positive}
      onDelete={onDelete}
    />
  )
}

export function FilterChips<T extends string>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
      <View style={styles.chips}>
        {options.map((o) => {
          const on = o.id === value
          return (
            <Pressable
              key={o.id}
              onPress={() => onChange(o.id)}
              hitSlop={{ top: 6, bottom: 6 }}
              style={[styles.chip, { backgroundColor: on ? t.ink : t.surface, borderColor: on ? t.ink : t.border }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.chipText, { color: on ? t.canvas : t.inkMuted }]}>{o.label}</Text>
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  chips: { flexDirection: "row", gap: 8 },
  chip: { minHeight: 34, justifyContent: "center", paddingHorizontal: 12, borderRadius: RADIUS.control, borderWidth: 1 },
  chipText: { fontSize: 13, fontWeight: "500" },
})
