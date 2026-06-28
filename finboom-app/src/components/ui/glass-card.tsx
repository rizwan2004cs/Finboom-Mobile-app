// Liquid Glass card — frosted blur + glass tint + specular highlight, matching
// the web app's `.glass` / `.glass-elevated` surfaces.

import { View, StyleSheet, type ViewProps, type ViewStyle } from "react-native"
import { BlurView } from "expo-blur"
import { LinearGradient } from "expo-linear-gradient"
import { useTheme } from "@/theme"

interface GlassCardProps extends ViewProps {
  elevated?: boolean
  radius?: number
  padding?: number
  contentStyle?: ViewStyle
}

export function GlassCard({
  children,
  elevated = false,
  radius = 20,
  padding = 20,
  style,
  contentStyle,
  ...rest
}: GlassCardProps) {
  const t = useTheme()
  return (
    <View
      style={[styles.wrap, { borderRadius: radius, borderColor: t.border }, style]}
      {...rest}
    >
      <BlurView
        intensity={elevated ? 60 : 24}
        tint={t.blurTint}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: elevated ? t.glassElevated : t.glass },
        ]}
      />
      <LinearGradient
        colors={t.specular}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[{ padding }, contentStyle]}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 2 },
  },
})
