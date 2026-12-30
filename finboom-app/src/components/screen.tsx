// Standard screen: the shared top bar, then (like the website) the page's own heading with its actions at
// the top of the scrolling content.

import { cloneElement, useEffect, useState, type ReactNode, type Ref } from "react"
import { ScrollView, StyleSheet, View, type ScrollViewProps } from "react-native"
import { ChevronLeft, type LucideIcon } from "lucide-react-native"
import { RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { ScreenSkeleton, Skeleton, type SkeletonKind } from "@/components/ui/skeleton"
import { TopBar } from "./top-bar"

export function Screen({ title, subtitle, children, scroll = true, onBack, right, hideHeading, contentStyle, refreshControl, scrollRef, onScrollY, overlay, loading, skeleton = "list" }: {
  title: string
  subtitle?: string
  children: ReactNode
  scroll?: boolean
  onBack?: () => void
  /** Action buttons beside the heading. */
  right?: ReactNode
  hideHeading?: boolean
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
    onRefresh: () => { setPulled(true); refreshControl.props.onRefresh?.() },
  })
  const heading = hideHeading ? null : (
    <View style={styles.heading}>
      {onBack && (
        <Pressable onPress={onBack} hitSlop={10} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
          <ChevronLeft size={22} color={t.ink} />
        </Pressable>
      )}
      <View style={styles.headingText}>
        <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>{title}</Text>
        {loading && subtitle ? <View style={styles.subtitleSkeleton}><Skeleton w="55%" h={12} /></View> : subtitle ? <Text style={[styles.subtitle, { color: t.inkFaint }]} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {right ? <View style={styles.actions}>{right}</View> : null}
    </View>
  )
  return (
    <View style={[styles.root, { backgroundColor: t.canvas }]}>
      <TopBar />
      {scroll ? (
        <View style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          onScroll={onScrollY && ((e) => onScrollY(e.nativeEvent.contentOffset.y))}
          scrollEventThrottle={64}
          contentContainerStyle={[styles.content, contentStyle]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={pull}
        >
          {heading}
          {loading ? <ScreenSkeleton kind={skeleton} /> : children}
        </ScrollView>
        {overlay}
        </View>
      ) : (
        <View style={styles.flex}>{heading}{loading ? <ScreenSkeleton kind={skeleton} /> : children}</View>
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
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  back: { width: 28, height: 44, marginLeft: -6, alignItems: "center", justifyContent: "center" },
  headingText: { flex: 1, minWidth: 0 },
  title: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
  subtitleSkeleton: { marginTop: 6 },
  subtitle: { fontSize: 14, marginTop: 1 },
  actions: { flexDirection: "row", gap: 8 },
  btn: { width: 44, height: 44, borderRadius: RADIUS.control, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  btnWide: { width: 52 },
})
