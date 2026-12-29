// Bottom-sheet modal used by every add/edit form. Provides a glass header,
// keyboard-aware scrolling body, and a sticky submit (+ optional delete) footer.

import { ReactNode } from "react"
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { BlurView } from "expo-blur"
import { X } from "lucide-react-native"
import { useTheme } from "@/theme"
import { GlassButton } from "./glass-button"

export function FormSheet({
  visible,
  onClose,
  title,
  children,
  onSubmit,
  submitLabel = "Save",
  submitting,
  submitDisabled,
  onDelete,
  error,
}: {
  visible: boolean
  onClose: () => void
  title: string
  children: ReactNode
  onSubmit: () => void
  submitLabel?: string
  submitting?: boolean
  submitDisabled?: boolean
  onDelete?: () => void
  /** A validation message shown above the submit button. */
  error?: string | null
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.kav}
      >
        <View style={[styles.sheet, { backgroundColor: t.canvas, maxHeight: "92%" }]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: t.inkFaint }]} />
          </View>
          <View style={[styles.header, { borderBottomColor: t.border }]}>
            <Text style={[styles.title, { color: t.ink }]}>{title}</Text>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: t.glass }]}>
              <X size={16} color={t.ink} strokeWidth={2.5} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          {error ? (
            <Text style={[styles.error, { color: t.negative }]} accessibilityRole="alert">{error}</Text>
          ) : null}

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12, borderTopColor: t.border }]}>
            <BlurView intensity={30} tint={t.blurTint} style={StyleSheet.absoluteFill} />
            {onDelete && (
              <GlassButton label="Delete" variant="destructive" onPress={onDelete} style={styles.deleteBtn} />
            )}
            <GlassButton
              label={submitLabel}
              variant="primary"
              fullWidth
              loading={submitting}
              disabled={submitDisabled}
              onPress={onSubmit}
              style={styles.submitBtn}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  kav: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: "hidden",
  },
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
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: 20, gap: 16 },
  error: { fontSize: 13, fontWeight: "500", paddingHorizontal: 20, paddingTop: 10 },
  footer: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  deleteBtn: { flexShrink: 0 },
  submitBtn: { flex: 1 },
})
