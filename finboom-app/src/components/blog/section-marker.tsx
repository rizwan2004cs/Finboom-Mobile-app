// The small pill on the right edge of an article: one line per section, the current one darker. Tap it for
// the list of sections. It keeps its own state, so scrolling never re-renders the article itself.

import { useEffect, useState, type RefObject } from "react"
import { Modal, Pressable as RNPressable, ScrollView, StyleSheet, View } from "react-native"
import * as Haptics from "expo-haptics"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"

export interface Section { key: string; text: string }

/** How far below the top of the screen a heading counts as "reached". */
const READING_LINE = 120

export function SectionMarker({ sections, tops, track, onJump }: {
  sections: Section[]
  /** Heading positions in the scroll content, filled in as the article lays out. */
  tops: RefObject<Record<string, number>>
  /** The screen calls this with every scroll offset. */
  track: RefObject<((y: number) => void) | null>
  onJump: (y: number) => void
}) {
  const t = useTheme()
  const [current, setCurrent] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    track.current = (y) => {
      let at = 0
      sections.forEach((s, i) => { if ((tops.current[s.key] ?? Infinity) <= y + READING_LINE) at = i })
      setCurrent(at)
    }
    return () => { track.current = null }
  }, [sections, tops, track])

  if (sections.length < 2) return null

  const jump = (s: Section, i: number) => {
    Haptics.selectionAsync().catch(() => {})
    setOpen(false)
    setCurrent(i)
    const y = tops.current[s.key]
    if (y !== undefined) onJump(Math.max(0, y - 12))
  }

  return (
    <>
      <View style={styles.host} pointerEvents="box-none">
        <Pressable
          onPress={() => setOpen(true)}
          hitSlop={{ left: 18, right: 4, top: 14, bottom: 14 }}
          style={[styles.pill, { backgroundColor: t.surface, borderColor: t.border }]}
          accessibilityRole="button"
          accessibilityLabel={`Jump to a section. Now in ${sections[current]?.text ?? ""}`}
        >
          {sections.map((s, i) => (
            <View key={s.key} style={[styles.line, i === current ? { width: 11, backgroundColor: t.ink } : { width: 8, backgroundColor: t.inkFaint, opacity: 0.5 }]} />
          ))}
        </Pressable>
      </View>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <RNPressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close section list">
          <View style={[styles.list, { backgroundColor: t.surface, borderColor: t.border }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {sections.map((s, i) => (
                <Pressable
                  key={s.key}
                  onPress={() => jump(s, i)}
                  style={[styles.item, i === current && { backgroundColor: t.wash }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: i === current }}
                >
                  <Text style={[styles.text, { color: i === current ? t.ink : t.inkMuted, fontWeight: i === current ? "600" : "400" }]} numberOfLines={2}>{s.text}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </RNPressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  host: { position: "absolute", right: 0, top: 0, bottom: 0, justifyContent: "center" },
  pill: { width: 15, alignItems: "center", gap: 5, paddingVertical: 9, borderWidth: 1, borderRightWidth: 0, borderTopLeftRadius: 8, borderBottomLeftRadius: 8 },
  line: { height: 2, borderRadius: 1 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.3)", alignItems: "flex-end", justifyContent: "center", paddingRight: 24, paddingLeft: 48 },
  list: { width: "100%", maxWidth: 320, maxHeight: "60%", borderWidth: 1, borderRadius: RADIUS.card, padding: 6 },
  item: { paddingHorizontal: 12, paddingVertical: 11, borderRadius: RADIUS.control },
  text: { fontSize: 14, lineHeight: 19 },
})
