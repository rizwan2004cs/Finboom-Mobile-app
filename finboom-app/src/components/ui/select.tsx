// Dropdown: a sunken field showing the current choice; tapping opens a sheet with the options.

import { useState } from "react"
import { Keyboard, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from "react-native"
import { Check, ChevronDown, type LucideIcon } from "lucide-react-native"
import { FONT, RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Sheet } from "@/components/ui/sheet"
import { Text } from "@/components/ui/text"

/** Lists longer than this get a search box. */
const SEARCH_FROM = 9

export function Select({ title, value, options, onChange, Icon = ChevronDown, style }: {
  title: string
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  Icon?: LucideIcon
  style?: StyleProp<ViewStyle>
}) {
  const t = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const q = query.trim().toLowerCase()
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  const show = () => {
    Keyboard.dismiss()
    setQuery("")
    setOpen(true)
  }
  const current = options.find((o) => o.value === value)?.label ?? ""
  return (
    <>
      <Pressable
        onPress={show}
        pressScale={0.98}
        style={[styles.field, { backgroundColor: t.sunken }, style]}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current}`}
      >
        <Text style={[styles.text, { color: t.ink }]} numberOfLines={1}>{current}</Text>
        <Icon size={16} color={t.inkMuted} strokeWidth={1.8} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        {options.length >= SEARCH_FROM && (
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search"
            placeholderTextColor={t.inkFaint}
            accessibilityLabel={`Search ${title}`}
            autoCorrect={false}
            style={[styles.search, { color: t.ink, backgroundColor: t.surface, borderColor: t.border }]}
          />
        )}
        {shown.length === 0 && <Text style={[styles.none, { color: t.inkFaint }]}>No matches</Text>}
        {shown.map((o) => (
          <Pressable
            key={o.value}
            pressScale={0.99}
            onPress={() => { onChange(o.value); setOpen(false) }}
            style={[styles.option, o.value === value && { backgroundColor: t.sunken }]}
            accessibilityRole="button"
            accessibilityState={{ selected: o.value === value }}
          >
            <Text style={[styles.optionText, { color: t.ink }]}>{o.label}</Text>
            <View>{o.value === value && <Check size={17} color={t.ink} />}</View>
          </Pressable>
        ))}
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  field: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 46, paddingHorizontal: 14, borderRadius: RADIUS.control },
  text: { fontSize: 14, flexShrink: 1 },
  search: { minHeight: 46, borderRadius: RADIUS.control, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, marginBottom: 8, fontSize: 15, fontFamily: FONT.regular },
  none: { fontSize: 14, textAlign: "center", paddingVertical: 20 },
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, paddingHorizontal: 14, borderRadius: RADIUS.control },
  optionText: { fontSize: 15, flexShrink: 1 },
})
