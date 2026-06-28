// Liquid Glass button with press-scale feedback and three variants, matching the
// web app's primary / default / destructive button styles.

import { useRef } from "react"
import {
  Animated,
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  type ViewStyle,
} from "react-native"
import { BlurView } from "expo-blur"
import * as Haptics from "expo-haptics"
import { useTheme } from "@/theme"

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

export function GlassButton({
  label,
  onPress,
  variant = "default",
  disabled,
  loading,
  icon,
  style,
  fullWidth,
}: GlassButtonProps) {
  const t = useTheme()
  const scale = useRef(new Animated.Value(1)).current

  const animate = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 0 }).start()

  const isPrimary = variant === "primary"
  const isDestructive = variant === "destructive"

  const bg = isPrimary ? t.ink : isDestructive ? "rgba(255,59,48,0.14)" : t.glass
  const fg = isPrimary ? t.canvas : isDestructive ? t.negative : t.ink

  const handlePress = () => {
    if (disabled || loading) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    onPress?.()
  }

  return (
    <Animated.View style={[{ transform: [{ scale }] }, fullWidth && styles.full, style]}>
      <Pressable
        onPressIn={() => animate(0.97)}
        onPressOut={() => animate(1)}
        onPress={handlePress}
        disabled={disabled || loading}
        style={[styles.btn, { borderColor: t.border, opacity: disabled ? 0.5 : 1 }]}
      >
        {!isPrimary && (
          <BlurView intensity={24} tint={t.blurTint} style={StyleSheet.absoluteFill} />
        )}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }]} />
        <View style={styles.row}>
          {loading ? (
            <ActivityIndicator color={fg} size="small" />
          ) : (
            <>
              {icon}
              <Text style={[styles.label, { color: fg }]}>{label}</Text>
            </>
          )}
        </View>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  full: { alignSelf: "stretch" },
  btn: {
    overflow: "hidden",
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 50,
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
  },
})
