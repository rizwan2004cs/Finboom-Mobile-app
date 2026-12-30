// Text with FinBoom's type rules (the website's DESIGN.md section 3): Geist for everything, and every
// numeral in Geist Mono with tabular figures. A string that is just a number or an amount (`₹1,23,456`,
// `-8.7%`, `₹1.4L`, `32`) is set in mono automatically; pass `mono` to force it (for mixed text such as a
// date) or `mono={false}` to opt out. Weight comes from the style's fontWeight, mapped to the loaded face.

import type { ReactNode } from "react"
import { Text as RNText, StyleSheet, type TextProps } from "react-native"
import { FONT } from "@/theme"

const NUMERIC = /^\s*[−+\-–]?\s*[₹$€£]?\s?[\d,]+(\.\d+)?\s?(Cr|L|K)?\s?%?\s*$/

export function isNumericText(children: ReactNode): boolean {
  if (typeof children === "number") return true
  return typeof children === "string" && children.length > 0 && NUMERIC.test(children)
}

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

export function Text({ style, mono, children, ...rest }: TextProps & { mono?: boolean }) {
  const flat = StyleSheet.flatten(style) ?? {}
  const weight = String(flat.fontWeight ?? "400")
  const useMono = mono ?? isNumericText(children)
  return (
    <RNText
      {...rest}
      style={[
        style,
        {
          fontFamily: useMono ? monoFace(weight) : sans(weight),
          // The face carries the weight; leaving fontWeight set makes Android fake-bold it again.
          fontWeight: "normal",
          ...(useMono ? { fontVariant: ["tabular-nums" as const] } : null),
        },
      ]}
    >
      {children}
    </RNText>
  )
}
