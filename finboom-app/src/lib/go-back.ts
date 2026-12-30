import { router } from "expo-router"

/** Back to the previous screen, or Home when there isn't one (opened from a link or notification). */
export function goBack() {
  if (router.canGoBack()) router.back()
  else router.navigate("/")
}
