// The phone's own splash logo stays up for the whole launch and goes away when the first real screen is
// drawn, so opening the app shows one loading screen, not the splash followed by the in-app loader.

import { useEffect } from "react"
import * as SplashScreen from "expo-splash-screen"

SplashScreen.preventAutoHideAsync().catch(() => {})
SplashScreen.setOptions({ duration: 200, fade: true })

/** Mount this inside the first screen worth showing. */
export function HideSplash() {
  useEffect(() => { SplashScreen.hideAsync().catch(() => {}) }, [])
  return null
}
