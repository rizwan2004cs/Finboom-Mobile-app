// Theme tokens + provider for FinBoom's "Ledger Instrument" design system, the same one the website
// uses (see the website's DESIGN.md): flat paper, ONE slate ink with every grey being that ink at a lower
// alpha, hairline borders, one saffron accent, mono numerals. No glass, no blur, no shadows on cards.
// Resolves light/dark from the OS or a saved override.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useColorScheme } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"

export type ThemePreference = "light" | "dark" | "system"
export type ColorScheme = "light" | "dark"

export interface ThemeTokens {
  scheme: ColorScheme
  /** Page ground (the website's --paper). */
  canvas: string
  /** Cards, sheets, rows (--surface). */
  surface: string
  /** Primary text and primary buttons (--ink). */
  ink: string
  /** Secondary text (--ink-64 tier). */
  inkMuted: string
  /** Tertiary text and placeholders (--ink-44 tier): the floor for any text. */
  inkFaint: string
  /** Inputs, dropdowns and segmented controls (--surface-sunken). */
  sunken: string
  /** Wash for hover/pressed/zebra and sunken fields (--ink-06). */
  wash: string
  /** 1px hairline border (--ink-12). */
  border: string
  /** Kept for older call sites: now the wash and the surface. */
  glass: string
  glassElevated: string
  blurTint: "light" | "dark"
  /** Profit, surplus, on-track. Only ever on a real signed quantity. */
  positive: string
  /** Loss, overspend, overdue. */
  negative: string
  /** The one accent: brand, active navigation, focus. Never encodes gain or loss. */
  accent: string
}

const LIGHT: ThemeTokens = {
  scheme: "light",
  canvas: "#FBFCFD",
  surface: "#FFFFFF",
  sunken: "#F4F6F8",
  ink: "#1E2A36",
  inkMuted: "rgba(30,42,54,0.78)",
  inkFaint: "rgba(30,42,54,0.68)",
  wash: "rgba(30,42,54,0.06)",
  border: "rgba(30,42,54,0.12)",
  glass: "rgba(30,42,54,0.06)",
  glassElevated: "#FFFFFF",
  blurTint: "light",
  positive: "#1E7A4D",
  negative: "#B3243B",
  accent: "#B8560F",
}

const DARK: ThemeTokens = {
  scheme: "dark",
  canvas: "#0C0E11",
  surface: "#14171B",
  sunken: "#1A1E23",
  ink: "#E8EDF2",
  inkMuted: "rgba(232,237,242,0.74)",
  inkFaint: "rgba(232,237,242,0.56)",
  wash: "rgba(232,237,242,0.06)",
  border: "rgba(232,237,242,0.12)",
  glass: "rgba(232,237,242,0.06)",
  glassElevated: "#14171B",
  blurTint: "dark",
  positive: "#3DBE81",
  negative: "#F2637E",
  accent: "#E0873C",
}

/** Font families (loaded in the root layout). Numerals are ALWAYS mono; that is the product's signature. */
export const FONT = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
  mono: "GeistMono_400Regular",
  monoMedium: "GeistMono_500Medium",
  monoSemibold: "GeistMono_600SemiBold",
} as const

/** Radius scale: cards, sheets and modals 10; inputs, buttons and rows 8; chips, pills and avatars full. */
export const RADIUS = { card: 10, control: 8, pill: 999 } as const

/** Motion: the website's easing and durations. Nothing over 300ms; never ease-in. */
export const MOTION = { press: 120, fast: 160, base: 200, slow: 260 } as const

interface ThemeContextValue {
  tokens: ThemeTokens
  preference: ThemePreference
  setPreference: (p: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const PREF_KEY = "finboom-theme"

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme()
  const [preference, setPreferenceState] = useState<ThemePreference>("system")

  useEffect(() => {
    AsyncStorage.getItem(PREF_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") {
          setPreferenceState(saved)
        }
      })
      .catch(() => {})
  }, [])

  const setPreference = (p: ThemePreference) => {
    setPreferenceState(p)
    AsyncStorage.setItem(PREF_KEY, p).catch(() => {})
  }

  const scheme: ColorScheme =
    preference === "system" ? (system === "dark" ? "dark" : "light") : preference

  const value = useMemo<ThemeContextValue>(
    () => ({ tokens: scheme === "dark" ? DARK : LIGHT, preference, setPreference }),
    [scheme, preference]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeTokens {
  const ctx = useContext(ThemeContext)
  return ctx?.tokens ?? LIGHT
}

export function useThemePreference() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useThemePreference must be used within ThemeProvider")
  return { preference: ctx.preference, setPreference: ctx.setPreference }
}
