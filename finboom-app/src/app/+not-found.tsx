// An old or mistyped link opens Home instead of the router's black "Unmatched Route" page.

import { Redirect } from "expo-router"

export default function NotFound() {
  return <Redirect href="/" />
}
