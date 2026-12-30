// A simple bottom sheet (backdrop, handle, title, close) for lists and pickers. Forms with a submit
// button use FormSheet instead.

import type { ReactNode } from "react"
import { Modal, ScrollView, StyleSheet, View } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { X } from "lucide-react-native"
import { useTheme } from "@/theme"

export function Sheet({
  visible,
  onClose,
  title,
  actions,
  children,
}: {
  visible: boolean
  onClose: () => void
  title: string
  /** Small buttons shown beside the close button. */
  actions?: ReactNode
  children: ReactNode
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.bottom} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: t.canvas, paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: t.inkFaint }]} />
          </View>
          <View style={[styles.header, { borderBottomColor: t.border }]}>
            <Text style={[styles.title, { color: t.ink }]}>{title}</Text>
            <View style={styles.headerRight}>
              {actions}
              <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: t.glass }]} hitSlop={8}>
                <X size={16} color={t.ink} strokeWidth={2.5} />
              </Pressable>
            </View>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(12,14,17,0.45)" },
  bottom: { flex: 1, justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 10, borderTopRightRadius: 10, maxHeight: "80%", overflow: "hidden" },
  handleWrap: { alignItems: "center", paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, opacity: 0.5 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontWeight: "700" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  body: { padding: 12 },
})
