// The assistant chat: messages, quick-reply chips, a confirmation card before anything changes, and an
// Undo on each receipt. Full-height sheet with the keyboard handled.

import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, TextInput, View } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import * as Haptics from "expo-haptics"
import { ArrowUp, Plus, Sparkles, Undo2, X } from "lucide-react-native"
import { useTheme } from "@/theme"
import { useAssistant, type ChatMessage } from "@/providers/assistant-context"

const SUGGESTIONS = [
  "Add ₹200 tea expense",
  "How much did I spend on food this month?",
  "What's my net worth?",
  "Open Parties",
]

export function AssistantSheet() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const { close, messages, pending, busy, send, confirm, cancelPending, undo, newChat } = useAssistant()
  const [input, setInput] = useState("")
  const scroll = useRef<ScrollView>(null)
  const visible = messages.filter((m) => !m.hidden)

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60)
    return () => clearTimeout(id)
  }, [visible.length, pending, busy])

  const submit = (text: string) => {
    if (!text.trim() || busy) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    setInput("")
    send(text)
  }
  const lastAssistant = [...visible].reverse().find((m) => m.role === "assistant")

  const bubble = (m: ChatMessage) => {
    const mine = m.role === "user"
    return (
      <View key={m.id} style={[styles.msgRow, mine && styles.msgRowMine]}>
        <View
          style={[
            styles.bubble,
            mine ? { backgroundColor: t.ink } : { backgroundColor: t.glass, borderColor: t.border, borderWidth: StyleSheet.hairlineWidth },
          ]}
        >
          <Text style={[styles.bubbleText, { color: mine ? t.canvas : t.ink }]} selectable>{m.content}</Text>
          {m.undo && (
            <Pressable
              onPress={() => undo(m)}
              disabled={m.undone || busy}
              style={styles.undo}
              accessibilityRole="button"
            >
              <Undo2 size={14} color={m.undone ? t.inkFaint : t.inkMuted} />
              <Text style={[styles.undoText, { color: m.undone ? t.inkFaint : t.inkMuted }]}>{m.undone ? "Undone" : "Undo"}</Text>
            </Pressable>
          )}
        </View>
      </View>
    )
  }

  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={[styles.screen, { backgroundColor: t.canvas, paddingTop: insets.top }]}
      >
        <View style={[styles.header, { borderBottomColor: t.border }]}>
          <View style={styles.headerLeft}>
            <Sparkles size={18} color={t.ink} />
            <Text style={[styles.title, { color: t.ink }]}>Ask FinBoom</Text>
          </View>
          <View style={styles.headerRight}>
            {visible.length > 0 && (
              <Pressable onPress={newChat} hitSlop={8} accessibilityLabel="New chat">
                <Plus size={20} color={t.inkMuted} />
              </Pressable>
            )}
            <Pressable onPress={close} hitSlop={8} style={[styles.closeBtn, { backgroundColor: t.glass }]} accessibilityLabel="Close">
              <X size={16} color={t.ink} strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>

        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {visible.length === 0 ? (
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: t.ink }]}>What can I do for you?</Text>
              <Text style={[styles.emptySub, { color: t.inkMuted }]}>
                Log expenses, add assets, set budgets, record money lent, or ask about your spending.
              </Text>
              <View style={styles.chips}>
                {SUGGESTIONS.map((s) => (
                  <Pressable key={s} onPress={() => submit(s)} style={[styles.chip, { backgroundColor: t.glass, borderColor: t.border }]}>
                    <Text style={[styles.chipText, { color: t.ink }]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            visible.map(bubble)
          )}

          {!pending && !busy && lastAssistant?.options && lastAssistant.id === visible[visible.length - 1]?.id && (
            <View style={styles.chips}>
              {lastAssistant.options.map((o) => (
                <Pressable key={o} onPress={() => submit(o)} style={[styles.chip, { backgroundColor: t.glass, borderColor: t.border }]}>
                  <Text style={[styles.chipText, { color: t.ink }]}>{o}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {pending && (
            <View style={[styles.confirm, { backgroundColor: t.glassElevated, borderColor: t.border }]}>
              <Text style={[styles.confirmLabel, { color: t.inkMuted }]}>Confirm</Text>
              <Text style={[styles.confirmText, { color: t.ink }]}>{pending.summary}</Text>
              <View style={styles.confirmBtns}>
                <Pressable onPress={cancelPending} disabled={busy} style={[styles.btn, { backgroundColor: t.glass, borderColor: t.border, borderWidth: StyleSheet.hairlineWidth }]}>
                  <Text style={[styles.btnText, { color: t.ink }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
                    confirm()
                  }}
                  disabled={busy}
                  style={[styles.btn, { backgroundColor: t.ink }]}
                >
                  <Text style={[styles.btnText, { color: t.canvas }]}>Confirm</Text>
                </Pressable>
              </View>
            </View>
          )}

          {busy && (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={t.inkMuted} />
              <Text style={[styles.typingText, { color: t.inkMuted }]}>Thinking…</Text>
            </View>
          )}
        </ScrollView>

        <View style={[styles.inputRow, { borderTopColor: t.border, paddingBottom: insets.bottom + 10 }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask or tell me something…"
            placeholderTextColor={t.inkFaint}
            style={[styles.input, { color: t.ink, backgroundColor: t.glass, borderColor: t.border }]}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={() => submit(input)}
            blurOnSubmit
          />
          <Pressable
            onPress={() => submit(input)}
            disabled={!input.trim() || busy}
            style={[styles.send, { backgroundColor: input.trim() && !busy ? t.ink : t.glass }]}
            accessibilityLabel="Send"
          >
            <ArrowUp size={18} color={input.trim() && !busy ? t.canvas : t.inkFaint} strokeWidth={2.5} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 14 },
  title: { fontSize: 18, fontWeight: "700" },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  body: { padding: 16, gap: 10, flexGrow: 1 },
  empty: { paddingTop: 36, gap: 10 },
  emptyTitle: { fontSize: 24, fontWeight: "800", letterSpacing: -0.5 },
  emptySub: { fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontSize: 14, fontWeight: "500" },
  msgRow: { flexDirection: "row" },
  msgRowMine: { justifyContent: "flex-end" },
  bubble: { maxWidth: "86%", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  undo: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  undoText: { fontSize: 12, fontWeight: "600" },
  confirm: { padding: 16, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, gap: 6, marginTop: 4 },
  confirmLabel: { fontSize: 12, fontWeight: "600" },
  confirmText: { fontSize: 16, fontWeight: "600" },
  confirmBtns: { flexDirection: "row", gap: 10, marginTop: 8 },
  btn: { flex: 1, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 15, fontWeight: "700" },
  typing: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  typingText: { fontSize: 13 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 42, maxHeight: 110, borderRadius: 21, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingTop: 11, paddingBottom: 11, fontSize: 15 },
  send: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
})
