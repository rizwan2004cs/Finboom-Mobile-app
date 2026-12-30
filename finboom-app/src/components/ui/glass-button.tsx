// The button. Names kept from the old glass design; now the website's flat button: 8px corners, ink fill
// for primary, a hairline surface for default, loss ink for destructive. Press = scale 0.97 in 120ms.

import { ActivityIndicator, StyleSheet, View, type ViewStyle } from "react-native"
import * as Haptics from "expo-haptics"
import { RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"

type Variant = "primary" | "default" | "destructive"

interface GlassButtonProps {
  label: string
  onPress?: () => void
  variant?: Variant
  disabled?: boolean
  loading?: boolean
  icon?: React.ReactNode
  style?: ViewStyle
  fullWidth?: boolean
}

export function GlassButton({ label, onPress, variant = "default", disabled, loading, icon, style, fullWidth }: GlassButtonProps) {
  const t = useTheme()
  const isPrimary = variant === "primary"
  const isDestructive = variant === "destructive"
  const bg = isPrimary ? t.ink : t.surface
  const fg = isPrimary ? t.canvas : isDestructive ? t.negative : t.ink
  const border = isPrimary ? t.ink : isDestructive ? t.negative : t.border

  return (
    <Pressable
      onPress={() => {
        if (disabled || loading) return
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
        onPress?.()
      }}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.btn, { backgroundColor: bg, borderColor: border, opacity: disabled ? 0.5 : 1 }, fullWidth && styles.full, style]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={fg} size="small" />
        ) : (
          <>
            {icon}
            <Text style={[styles.label, { color: fg }]} numberOfLines={1}>{label}</Text>
          </>
        )}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  full: { alignSelf: "stretch" },
  btn: { borderRadius: RADIUS.control, borderWidth: 1, minHeight: 48, justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 12 },
  label: { fontSize: 15, fontWeight: "600" },
})
