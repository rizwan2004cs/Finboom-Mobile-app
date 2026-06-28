import { Tabs } from "expo-router"
import { CustomTabBar } from "@/components/tab-bar"

export default function TabsLayout() {
  return (
    <Tabs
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
