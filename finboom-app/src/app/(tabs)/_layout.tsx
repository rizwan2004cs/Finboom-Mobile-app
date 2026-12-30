import { Tabs } from "expo-router"
import { CustomTabBar } from "@/components/tab-bar"

export default function TabsLayout() {
  return (
    <Tabs
      // Every screen is a sibling tab, so Back must retrace the real path (the default jumps to Home).
      backBehavior="fullHistory"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="assets" />
      <Tabs.Screen name="transactions" />
      <Tabs.Screen name="liabilities" />
    </Tabs>
  )
}
