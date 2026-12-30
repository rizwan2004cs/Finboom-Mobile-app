// The card. File and export names are kept from the old glass design so existing screens import it
// unchanged, but it is now the website's flat card: a white (or dark) surface, a 1px ink-12 hairline,
// 10px corners. No blur, no gradient, no shadow. Depth is the hairline and whitespace.

import { View, type ViewProps, type ViewStyle } from "react-native"
import { RADIUS, useTheme } from "@/theme"

interface GlassCardProps extends ViewProps {
  /** Accepted for older call sites; the ledger has no elevation. */
  elevated?: boolean
  radius?: number
  padding?: number
  contentStyle?: ViewStyle
}

export function GlassCard({
  children,
  radius = RADIUS.card,
  padding = 16,
  style,
  contentStyle,
  elevated: _elevated,
  ...rest
}: GlassCardProps) {
  const t = useTheme()
  return (
    <View
      style={[{ backgroundColor: t.surface, borderColor: t.border, borderWidth: 1, borderRadius: radius, padding }, style]}
      {...rest}
    >
      <View style={contentStyle}>{children}</View>
    </View>
  )
}
