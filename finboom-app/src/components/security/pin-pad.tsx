// Numeric PIN keypad shared by the lock gate and the settings setup flow:
// four dot indicators above a 3x4 keypad (1-9, optional biometric key, 0,
// backspace). Pure controlled component — parent owns the value + submit logic.

import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import * as Haptics from "expo-haptics"
import { Delete, Fingerprint } from "lucide-react-native"
import { useTheme } from "@/theme"

export function PinPad({
  value,
  onChange,
  length = 4,
  error,
  disabled,
  onBiometric,
}: {
  value: string
  onChange: (v: string) => void
  length?: number
  error?: boolean
  disabled?: boolean
  onBiometric?: () => void
}) {
  const t = useTheme()

  const press = (digit: string) => {
    if (disabled || value.length >= length) return
    Haptics.selectionAsync().catch(() => {})
    onChange(value + digit)
  }
  const backspace = () => {
    if (disabled || value.length === 0) return
    Haptics.selectionAsync().catch(() => {})
    onChange(value.slice(0, -1))
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"]

  return (
    <View style={styles.wrap}>
      <View style={styles.dots}>
        {Array.from({ length }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: error
                  ? t.negative
                  : i < value.length
                    ? t.ink
                    : t.border,
                transform: [{ scale: !error && i < value.length ? 1.1 : 1 }],
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.grid}>
        {keys.map((k) => (
          <Pressable
            key={k}
            onPress={() => press(k)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.key,
              { borderColor: t.border, backgroundColor: pressed ? t.glass : "transparent" },
            ]}
          >
            <Text style={[styles.keyText, { color: t.ink }]}>{k}</Text>
          </Pressable>
        ))}

        {onBiometric ? (
          <Pressable onPress={onBiometric} disabled={disabled} style={styles.key}>
            <Fingerprint size={26} color={t.ink} />
          </Pressable>
        ) : (
          <View style={styles.key} />
        )}

        <Pressable
          onPress={() => press("0")}
          disabled={disabled}
          style={({ pressed }) => [
            styles.key,
            { borderColor: t.border, backgroundColor: pressed ? t.glass : "transparent" },
          ]}
        >
          <Text style={[styles.keyText, { color: t.ink }]}>0</Text>
        </Pressable>

        <Pressable onPress={backspace} disabled={disabled} style={styles.key}>
          <Delete size={24} color={t.inkMuted} />
        </Pressable>
      </View>
    </View>
  )
}

const KEY = 72

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 28 },
  dots: { flexDirection: "row", gap: 16 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  grid: {
    width: KEY * 3 + 36,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  key: {
    width: KEY,
    height: KEY,
    borderRadius: KEY / 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  keyText: { fontSize: 28, fontWeight: "500" },
})
