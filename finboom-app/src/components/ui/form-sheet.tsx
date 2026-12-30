// The bottom sheet every add/edit form uses: scrolling body, then an optional error line and a fixed
// submit (and optional delete) button that stays above the keyboard.

import type { ReactNode } from "react"
import { Alert, ScrollView, StyleSheet, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useKeyboardOpen } from "@/hooks/use-keyboard-open"
import { useTheme } from "@/theme"
import { BottomSheet } from "@/components/ui/bottom-sheet"
import { GlassButton } from "@/components/ui/glass-button"
import { Text } from "@/components/ui/text"

export function FormSheet({ visible, onClose, title, children, onSubmit, submitLabel = "Save", submitting, submitDisabled, onDelete, confirmDelete = "Delete this?", error }: {
  visible: boolean
  onClose: () => void
  title: string
  children: ReactNode
  onSubmit: () => void
  submitLabel?: string
  submitting?: boolean
  submitDisabled?: boolean
  /** Runs after the user confirms. */
  onDelete?: () => void
  confirmDelete?: string
  /** A validation message shown above the submit button. */
  error?: string | null
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const typing = useKeyboardOpen()
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {error ? <Text style={[styles.error, { color: t.negative }]} accessibilityRole="alert">{error}</Text> : null}
      <View style={[styles.footer, { paddingBottom: (typing ? 0 : insets.bottom) + 12, borderTopColor: t.border }]}>
        {onDelete && <GlassButton label="Delete" variant="destructive" onPress={() => Alert.alert(confirmDelete, "This can't be undone.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: onDelete }])} />}
        <GlassButton label={submitLabel} variant="primary" loading={submitting} disabled={submitDisabled} onPress={onSubmit} style={styles.submit} />
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 20, gap: 16 },
  error: { fontSize: 13, fontWeight: "500", paddingHorizontal: 20, paddingVertical: 8 },
  footer: { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1 },
  submit: { flex: 1 },
})
