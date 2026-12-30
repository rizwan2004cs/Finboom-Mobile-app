// The one bottom-sheet shell used by every menu, picker and form. The backdrop fades while the sheet
// slides (React Native's own "slide" moves both, dragging the dark backdrop up the screen). Drag the
// handle or header down, tap outside, or press back to dismiss. Reduced motion only fades.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, StyleSheet, View,
  useWindowDimensions,
} from "react-native"
import { X } from "lucide-react-native"
import { MOTION, useTheme } from "@/theme"
import { Text } from "@/components/ui/text"

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

export function BottomSheet({ visible, onClose, title, actions, background, children }: {
  visible: boolean
  onClose: () => void
  title: string
  /** Small buttons beside the close button. */
  actions?: ReactNode
  background?: string
  children: ReactNode
}) {
  const t = useTheme()
  const { height } = useWindowDimensions()
  const [mounted, setMounted] = useState(visible)
  const [reduced, setReduced] = useState(false)
  const progress = useRef(new Animated.Value(0)).current // 0 hidden, 1 shown
  const drag = useRef(new Animated.Value(0)).current

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {})
  }, [])

  const animate = useCallback(
    (to: 0 | 1, done?: () => void) =>
      Animated.timing(progress, { toValue: to, duration: to ? MOTION.slow : MOTION.base, easing: EASE_OUT, useNativeDriver: true })
        .start(({ finished }) => { if (finished) done?.() }),
    [progress],
  )

  useEffect(() => {
    if (visible) {
      drag.setValue(0)
      setMounted(true)
      animate(1)
    } else {
      animate(0, () => setMounted(false))
    }
  }, [visible, animate, drag])

  // Slide out first, then tell the parent, so parents that unmount the sheet still get the exit.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const dismiss = useCallback(() => animate(0, () => onCloseRef.current()), [animate])

  const pan = useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || g.vy > 0.8) dismiss()
        else Animated.timing(drag, { toValue: 0, duration: MOTION.base, easing: EASE_OUT, useNativeDriver: true }).start()
      },
    }),
    [drag, dismiss],
  )

  if (!mounted) return null
  const slide = reduced ? drag : Animated.add(drag, progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }))

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={dismiss}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Close" />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.host} pointerEvents="box-none">
        <Animated.View
          style={[styles.sheet, { backgroundColor: background ?? t.canvas, borderColor: t.border, opacity: reduced ? progress : 1, transform: [{ translateY: slide }] }]}
        >
          <View {...pan.panHandlers}>
            <View style={styles.handleWrap}><View style={[styles.handle, { backgroundColor: t.border }]} /></View>
            <View style={styles.header}>
              <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>{title}</Text>
              <View style={styles.right}>
                {actions}
                <Pressable onPress={dismiss} hitSlop={10} style={[styles.close, { backgroundColor: t.wash }]} accessibilityRole="button" accessibilityLabel="Close">
                  <X size={15} color={t.inkMuted} strokeWidth={2.4} />
                </Pressable>
              </View>
            </View>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: "rgba(12,14,17,0.42)" },
  host: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: 1, maxHeight: "88%", overflow: "hidden" },
  handleWrap: { alignItems: "center", paddingTop: 8, paddingBottom: 2 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, paddingVertical: 10 },
  title: { fontSize: 17, fontWeight: "600", flexShrink: 1 },
  right: { flexDirection: "row", alignItems: "center", gap: 14 },
  close: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
})
