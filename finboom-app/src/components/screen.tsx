// Standard screen: the top bar (the page's heading and actions, or the greeting on Home), then the content.

import { cloneElement, useEffect, useState, type ReactNode, type Ref } from "react"
import { ScrollView, StyleSheet, View, type ScrollViewProps } from "react-native"
import type { LucideIcon } from "lucide-react-native"
import { RADIUS, useTheme } from "@/theme"
import { KeyboardAvoider } from "@/components/ui/keyboard-avoider"
import { Pressable } from "@/components/ui/pressable"
import { ScreenSkeleton, type SkeletonKind } from "@/components/ui/skeleton"
import { TopBar } from "./top-bar"

export function Screen({ title, subtitle, children, scroll = true, right, home, contentStyle, refreshControl, scrollRef, onScrollY, overlay, loading, skeleton = "list" }: {
  title: string
  subtitle?: string
  children: ReactNode
  scroll?: boolean
  /** Action buttons beside the heading. */
  right?: ReactNode
  /** Home keeps the greeting, bell and avatar in the top bar. */
  home?: boolean
  contentStyle?: ScrollViewProps["contentContainerStyle"]
  refreshControl?: ScrollViewProps["refreshControl"]
  scrollRef?: Ref<ScrollView>
  /** Called with the scroll offset as the page moves. */
  onScrollY?: (y: number) => void
  /** Drawn over the scrolling content, under the top bar. */
  overlay?: ReactNode
  /** First load: shows a placeholder instead of the content, so nothing reads as empty or zero. */
  loading?: boolean
  skeleton?: SkeletonKind
}) {
  const t = useTheme()
  // The pull spinner answers a pull. A background sync already shows in the top bar, and a second spinner
  // over the placeholder would be two loaders for one wait.
  const [pulled, setPulled] = useState(false)
  const refreshing = !!refreshControl?.props.refreshing
  useEffect(() => { if (!refreshing) setPulled(false) }, [refreshing])
  const pull = refreshControl && cloneElement(refreshControl, {
    refreshing: refreshing && pulled,
    colors: [t.ink],
    progressBackgroundColor: t.surface,
    onRefresh: () => { setPulled(true); refreshControl.props.onRefresh?.() },
  })
  return (
    <View style={[styles.root, { backgroundColor: t.canvas }]}>
      <TopBar page={home ? undefined : { title, subtitle, right, loading }} />
      {scroll ? (
        <KeyboardAvoider style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScrollY && ((e) => onScrollY(e.nativeEvent.contentOffset.y))}
          scrollEventThrottle={64}
          contentContainerStyle={[styles.content, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={pull}
        >
          {loading ? <ScreenSkeleton kind={skeleton} /> : children}
        </ScrollView>
        {overlay}
        </KeyboardAvoider>
      ) : (
        <View style={styles.flex}>{loading ? <ScreenSkeleton kind={skeleton} /> : children}</View>
      )}
    </View>
  )
}

/** Square button for a page heading: filled for the main action, outlined for the rest. */
export function HeadingButton({ Icon, label, onPress, primary }: { Icon: LucideIcon; label: string; onPress: () => void; primary?: boolean }) {
  const t = useTheme()
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
      style={[styles.btn, primary && styles.btnWide, { backgroundColor: primary ? t.ink : t.surface, borderColor: primary ? t.ink : t.border }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon size={18} color={primary ? t.canvas : t.ink} strokeWidth={1.9} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, paddingBottom: 170, gap: 14 },
  btn: { width: 40, height: 40, borderRadius: RADIUS.control, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  btnWide: { width: 46 },
})
