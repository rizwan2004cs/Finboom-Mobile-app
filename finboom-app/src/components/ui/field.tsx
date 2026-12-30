// Form field primitives shared by every add/edit form: labelled text input,
// segmented control, selectable chip grid, and a switch row.

import { ReactNode } from "react"
import { View, TextInput, StyleSheet, type KeyboardTypeOptions } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { FONT, RADIUS, useTheme } from "@/theme"

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const t = useTheme()
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.ink }]}>{label}</Text>
      {hint && <Text style={[styles.hint, { color: t.inkFaint }]}>{hint}</Text>}
      {children}
    </View>
  )
}

export function TextField({
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoFocus,
  big,
}: {
  value: string
  onChangeText: (v: string) => void
  placeholder?: string
  keyboardType?: KeyboardTypeOptions
  multiline?: boolean
  autoFocus?: boolean
  big?: boolean
}) {
  const t = useTheme()
  return (
    <TextInput
      style={[
        styles.input,
        { color: t.ink, backgroundColor: t.surface, borderColor: t.border, fontFamily: big ? FONT.monoSemibold : FONT.regular },
        multiline && styles.multiline,
        big && styles.big,
      ]}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={t.inkFaint}
      keyboardType={keyboardType}
      multiline={multiline}
      autoFocus={autoFocus}
    />
  )
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  const t = useTheme()
  return (
    <View style={[styles.segment, { backgroundColor: t.sunken }]}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.segmentItem, active && { backgroundColor: t.surface }]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, { color: active ? t.ink : t.inkFaint }]}>{opt.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ChipGrid<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  const t = useTheme()
  return (
    <View style={styles.chips}>
      {options.map((opt) => {
        const active = opt.id === value
        return (
          <Pressable
            key={opt.id}
            onPress={() => onChange(opt.id)}
            style={[
              styles.chip,
              { borderColor: active ? t.ink : t.border, backgroundColor: active ? t.ink : "transparent" },
            ]}
          >
            <Text style={[styles.chipText, { color: active ? t.canvas : t.inkMuted }]}>
              {opt.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function Toggle({
  label,
  description,
  value,
  onValueChange,
}: {
  label: string
  description?: string
  value: boolean
  onValueChange: (v: boolean) => void
}) {
  const t = useTheme()
  return (
    <Pressable style={styles.toggleRow} onPress={() => onValueChange(!value)}>
      <View style={styles.toggleText}>
        <Text style={[styles.label, { color: t.ink }]}>{label}</Text>
        {description && <Text style={[styles.hint, { color: t.inkFaint }]}>{description}</Text>}
      </View>
      <View style={[styles.track, { backgroundColor: value ? t.ink : t.border }]}>
        <View style={[styles.thumb, { backgroundColor: t.canvas, transform: [{ translateX: value ? 20 : 2 }] }]} />
      </View>
    </Pressable>
  )
}

export function CheckRow({
  label,
  trailing,
  checked,
  onToggle,
}: {
  label: string
  trailing?: string
  checked: boolean
  onToggle: () => void
}) {
  const t = useTheme()
  return (
    <Pressable style={styles.checkRow} onPress={onToggle}>
      <View
        style={[
          styles.checkbox,
          { borderColor: checked ? t.ink : t.border, backgroundColor: checked ? t.ink : "transparent" },
        ]}
      >
        {checked && <Text style={[styles.checkMark, { color: t.canvas }]}>✓</Text>}
      </View>
      <Text style={[styles.checkLabel, { color: t.ink }]} numberOfLines={1}>{label}</Text>
      {trailing && <Text style={[styles.checkTrailing, { color: t.inkMuted }]}>{trailing}</Text>}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600" },
  hint: { fontSize: 12 },
  input: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
  },
  multiline: { minHeight: 72, textAlignVertical: "top" },
  big: { fontSize: 26, fontWeight: "800", textAlign: "center" },
  segment: {
    flexDirection: "row",
    borderRadius: RADIUS.control,
    padding: 3,
    gap: 3,
  },
  segmentItem: { flex: 1, minHeight: 40, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  segmentText: { fontSize: 13, fontWeight: "500" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: { fontSize: 13, fontWeight: "600" },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  toggleText: { flex: 1, gap: 2 },
  track: { width: 44, height: 26, borderRadius: 13, justifyContent: "center" },
  thumb: { width: 22, height: 22, borderRadius: 11 },
  checkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  checkMark: { fontSize: 13, fontWeight: "800" },
  checkLabel: { fontSize: 14, flex: 1 },
  checkTrailing: { fontSize: 12 },
})
