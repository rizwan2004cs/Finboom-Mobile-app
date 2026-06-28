import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react"
import { View, Text, Pressable, StyleSheet, useColorScheme } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react-native"
import { BlurView } from "expo-blur"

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

const ICON_COLOR: Record<ToastType, string> = {
  success: "#34c759",
  error: "#ff3b30",
  info: "#0a84ff",
}

function ToastIcon({ type }: { type: ToastType }) {
  const color = ICON_COLOR[type]
  if (type === "success") return <CheckCircle2 size={18} color={color} />
  if (type === "error") return <AlertTriangle size={18} color={color} />
  return <Info size={18} color={color} />
}

function ToastCard({ toast, onClose }: Readonly<{ toast: ToastItemData; onClose: () => void }>) {
  const dark = useColorScheme() === "dark"
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <BlurView
        intensity={60}
        tint={dark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: dark ? "rgba(38,38,40,0.6)" : "rgba(255,255,255,0.6)" },
        ]}
      />
      <ToastIcon type={toast.type} />
      <Text style={[styles.message, { color: dark ? "#fff" : "#1d1d1f" }]} numberOfLines={3}>
        {toast.message}
      </Text>
      <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Dismiss">
        <X size={15} color="#86868b" />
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
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.4)",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  message: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
  },
})
