import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"
import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react-native"

type ToastType = "success" | "error" | "info"

interface ToastItemData {
  id: number
  type: ToastType
  message: string
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
}

// No-op fallback so the hook is safe to call even if a provider isn't mounted.
const NOOP: ToastContextValue = {
  toast: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  return useContext(ToastContext) ?? NOOP
}

function ToastIcon({ type }: { type: ToastType }) {
  const t = useTheme()
  const color = type === "success" ? t.positive : type === "error" ? t.negative : t.inkMuted
  if (type === "success") return <CheckCircle2 size={18} color={color} />
  if (type === "error") return <AlertTriangle size={18} color={color} />
  return <Info size={18} color={color} />
}

function ToastCard({ toast, onClose }: Readonly<{ toast: ToastItemData; onClose: () => void }>) {
  const t = useTheme()
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityLiveRegion="polite">
      <ToastIcon type={toast.type} />
      <Text style={[styles.message, { color: t.ink }]} numberOfLines={3}>
        {toast.message}
      </Text>
      <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Dismiss">
        <X size={15} color={t.inkFaint} />
      </Pressable>
    </View>
  )
}

export function ToastProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [toasts, setToasts] = useState<ToastItemData[]>([])
  const idRef = useRef(0)
  const insets = useSafeAreaInsets()

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, type: ToastType = "info") => {
      if (!message) return
      const id = (idRef.current += 1)
      setToasts((prev) => [...prev.slice(-2), { id, type, message }])
      setTimeout(() => remove(id), 4000)
    },
    [remove]
  )

  const success = useCallback((m: string) => toast(m, "success"), [toast])
  const error = useCallback((m: string) => toast(m, "error"), [toast])
  const info = useCallback((m: string) => toast(m, "info"), [toast])

  const value = useMemo(
    () => ({ toast, success, error, info }),
    [toast, success, error, info]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View style={[styles.host, { paddingBottom: insets.bottom + 16 }]} pointerEvents="box-none">
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onClose={() => remove(t.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  )
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    gap: 8,
    padding: 16,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 380,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    shadowColor: "#1E2A36",
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  message: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
})
