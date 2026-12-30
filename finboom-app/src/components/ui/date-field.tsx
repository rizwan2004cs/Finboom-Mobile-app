// A date shown as "31 Dec 2026"; tapping opens a calendar. The value stays "YYYY-MM-DD".

import { useState } from "react"
import { Keyboard, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, type LucideIcon } from "lucide-react-native"
import { RADIUS, useTheme } from "@/theme"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { addMonths, formatDay, monthGrid, MONTHS, parseISO, toISO, WEEKDAYS } from "@/lib/calendar"
import { Pressable } from "@/components/ui/pressable"
import { Sheet } from "@/components/ui/sheet"
import { Text } from "@/components/ui/text"

export function DateField({ value, onChange, title = "Pick a date", optional, style }: {
  value: string
  onChange: (v: string) => void
  title?: string
  /** Adds a Clear button for dates that may be left empty. */
  optional?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const t = useTheme()
  const [open, setOpen] = useState(false)
  const today = todayLocalISO()
  const [shown, setShown] = useState(() => parseISO(value) ?? parseISO(today)!)
  const label = formatDay(value)

  const show = () => {
    Keyboard.dismiss()
    setShown(parseISO(value) ?? parseISO(today)!)
    setOpen(true)
  }
  const pick = (v: string) => {
    onChange(v)
    setOpen(false)
  }
  const nav = (Icon: LucideIcon, by: number, name: string) => (
    <Pressable onPress={() => setShown((s) => ({ ...s, ...addMonths(s.year, s.month, by) }))} style={styles.nav} accessibilityRole="button" accessibilityLabel={name}>
      <Icon size={19} color={t.inkMuted} strokeWidth={1.8} />
    </Pressable>
  )

  return (
    <>
      <Pressable
        onPress={show}
        pressScale={0.98}
        style={[styles.field, { backgroundColor: t.surface, borderColor: t.border }, style]}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label || "not set"}`}
      >
        <Text style={[styles.text, { color: label ? t.ink : t.inkFaint }]} numberOfLines={1}>{label || "Not set"}</Text>
        <CalendarDays size={17} color={t.inkMuted} strokeWidth={1.8} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        <View style={styles.header}>
          {nav(ChevronsLeft, -12, "Previous year")}
          {nav(ChevronLeft, -1, "Previous month")}
          <Text style={[styles.month, { color: t.ink }]}>{MONTHS[shown.month]} {shown.year}</Text>
          {nav(ChevronRight, 1, "Next month")}
          {nav(ChevronsRight, 12, "Next year")}
        </View>
        <View style={styles.week}>
          {WEEKDAYS.map((d, i) => <Text key={i} style={[styles.weekday, { color: t.inkFaint }]}>{d}</Text>)}
        </View>
        {monthGrid(shown.year, shown.month).map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((day, i) => {
              if (day === null) return <View key={i} style={styles.cell} />
              const iso = toISO(shown.year, shown.month, day)
              const selected = iso === value
              return (
                <Pressable
                  key={i}
                  onPress={() => pick(iso)}
                  style={[styles.cell, selected && { backgroundColor: t.ink }, !selected && iso === today && { borderWidth: 1, borderColor: t.ink }]}
                  accessibilityRole="button"
                  accessibilityLabel={formatDay(iso)}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.day, { color: selected ? t.canvas : t.ink }]}>{day}</Text>
                </Pressable>
              )
            })}
          </View>
        ))}
        <View style={styles.footer}>
          <Pressable onPress={() => pick(today)} style={[styles.action, { backgroundColor: t.sunken }]} accessibilityRole="button">
            <Text style={[styles.actionText, { color: t.ink }]}>Today</Text>
          </Pressable>
          {optional && (
            <Pressable onPress={() => pick("")} style={[styles.action, { backgroundColor: t.sunken }]} accessibilityRole="button">
              <Text style={[styles.actionText, { color: t.ink }]}>Clear</Text>
            </Pressable>
          )}
        </View>
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 48, paddingHorizontal: 16, borderRadius: RADIUS.control, borderWidth: StyleSheet.hairlineWidth },
  text: { fontSize: 15, flexShrink: 1 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  nav: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  month: { flex: 1, textAlign: "center", fontSize: 15, fontWeight: "600" },
  week: { flexDirection: "row", gap: 4, marginBottom: 4 },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "500", paddingVertical: 4 },
  cell: { flex: 1, height: 44, borderRadius: RADIUS.control, alignItems: "center", justifyContent: "center" },
  day: { fontSize: 14 },
  footer: { flexDirection: "row", gap: 10, marginTop: 8 },
  action: { flex: 1, minHeight: 46, borderRadius: RADIUS.control, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 14, fontWeight: "600" },
})
