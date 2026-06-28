// Theme tokens + provider for the Liquid Glass design system (parity with the
// web app's globals.css). Resolves light/dark from the OS or a saved override.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useColorScheme } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"

export type ThemePreference = "light" | "dark" | "system"
export type ColorScheme = "light" | "dark"

export interface ThemeTokens {
  scheme: ColorScheme
  /** App canvas background (behind the mesh gradient). */
  canvas: string
  /** Primary text. */
  ink: string
  /** Secondary / muted text. */
  inkMuted: string
  /** Faint text. */
  inkFaint: string
  /** Standard glass fill (over a BlurView). */
  glass: string
  /** Elevated glass fill (headers, sheets, nav). */
  glassElevated: string
  /** Hairline border on glass. */
  border: string
  /** Specular highlight gradient stops. */
  specular: [string, string, string]
  blurTint: "light" | "dark"
  positive: string
  negative: string
  accent: string
}

const LIGHT: ThemeTokens = {
  scheme: "light",
  canvas: "#f5f5f7",
  ink: "#1d1d1f",
  inkMuted: "#6e6e73",
  inkFaint: "#86868b",
  glass: "rgba(255,255,255,0.45)",
  glassElevated: "rgba(255,255,255,0.72)",
  border: "rgba(255,255,255,0.6)",
  specular: ["rgba(255,255,255,0.6)", "rgba(255,255,255,0.05)", "rgba(255,255,255,0.3)"],
  blurTint: "light",
  positive: "#34c759",
  negative: "#ff3b30",
  accent: "#0a84ff",
}

const DARK: ThemeTokens = {
  scheme: "dark",
  canvas: "#000000",
  ink: "#f5f5f7",
  inkMuted: "#98989d",
  inkFaint: "#8e8e93",
  glass: "rgba(38,38,40,0.55)",
  glassElevated: "rgba(38,38,40,0.8)",
  border: "rgba(255,255,255,0.12)",
  specular: ["rgba(255,255,255,0.18)", "rgba(255,255,255,0.02)", "rgba(255,255,255,0.08)"],
  blurTint: "dark",
  positive: "#30d158",
  negative: "#ff453a",
  accent: "#0a84ff",
}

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
