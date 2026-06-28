// Standard screen scaffold: mesh background + top bar + scrollable content area
// sized to clear the floating tab bar. Used by every dashboard screen.

import { View, ScrollView, StyleSheet, type ScrollViewProps } from "react-native"
import { useTheme } from "@/theme"
import { MeshBackground } from "./mesh-background"
import { TopBar } from "./top-bar"

export function Screen({
  title,
  children,
  scroll = true,
  onBack,
  right,
  contentStyle,
  refreshControl,
}: {
  title: string
  children: React.ReactNode
  scroll?: boolean
  onBack?: () => void
  right?: React.ReactNode
  contentStyle?: ScrollViewProps["contentContainerStyle"]
  refreshControl?: ScrollViewProps["refreshControl"]
}) {
  const t = useTheme()
  return (
    <View style={[styles.root, { backgroundColor: t.canvas }]}>
      <MeshBackground />
      <TopBar title={title} onBack={onBack} right={right} />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    padding: 16,
    paddingBottom: 120,
    gap: 14,
  },
})
