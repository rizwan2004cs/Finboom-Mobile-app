// Dropdown: a sunken field showing the current choice; tapping opens a sheet with the options.

import { useState } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { Check, ChevronDown, type LucideIcon } from "lucide-react-native"
import { RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Sheet } from "@/components/ui/sheet"
import { Text } from "@/components/ui/text"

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
  const current = options.find((o) => o.value === value)?.label ?? ""
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        pressScale={0.98}
        style={[styles.field, { backgroundColor: t.sunken }, style]}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current}`}
      >
        <Text style={[styles.text, { color: t.ink }]} numberOfLines={1}>{current}</Text>
        <Icon size={16} color={t.inkMuted} strokeWidth={1.8} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title}>
        {options.map((o) => (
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
  option: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, paddingHorizontal: 14, borderRadius: RADIUS.control },
  optionText: { fontSize: 15, flexShrink: 1 },
})
