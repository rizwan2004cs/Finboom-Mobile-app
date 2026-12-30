// Text in FinBoom's faces: Geist by default, Geist Mono with `mono`. As on the website, mono is for the
// ledger figures (net worth, totals, receivables) and their small caps labels; amounts in cards and rows
// are Geist. Weight comes from the style's fontWeight, mapped to the loaded face.

import { Text as RNText, StyleSheet, type TextProps } from "react-native"
import { FONT } from "@/theme"

function sans(weight: string): string {
  switch (weight) {
    case "500": return FONT.medium
    case "600": return FONT.semibold
    case "700":
    case "800":
    case "900":
    case "bold": return FONT.bold
    default: return FONT.regular
  }
}

function monoFace(weight: string): string {
  switch (weight) {
    case "500": return FONT.monoMedium
    case "600":
    case "700":
    case "800":
    case "900":
    case "bold": return FONT.monoSemibold
    default: return FONT.mono
  }
}

export function Text({ style, mono = false, children, ...rest }: TextProps & { mono?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {}
  const weight = String(flat.fontWeight ?? "400")
  return (
    <RNText
      {...rest}
      style={[
        style,
        {
          fontFamily: mono ? monoFace(weight) : sans(weight),
          // The face carries the weight; leaving fontWeight set makes Android fake-bold it again.
          fontWeight: "normal",
          ...(mono ? { fontVariant: ["tabular-nums" as const] } : null),
        },
      ]}
    >
      {children}
    </RNText>
  )
}
