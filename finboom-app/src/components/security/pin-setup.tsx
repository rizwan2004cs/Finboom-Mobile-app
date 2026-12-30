// Settings control for the app lock: set / change / remove the 4-digit PIN and
// toggle biometric unlock. Mirrors the web PinSetup, adding the Face ID /
// fingerprint switch.

import { useEffect, useState } from "react"
import { View, StyleSheet, Modal } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { X } from "lucide-react-native"
import { useTheme } from "@/theme"
import { Toggle } from "@/components/ui/field"
import { PinPad } from "@/components/security/pin-pad"
import {
  hasPin,
  setPin as savePin,
  verifyPin,
  removePin,
  validatePin,
  isBiometricAvailable,
  isBiometricEnabled,
  setBiometricEnabled,
} from "@/lib/security/pin"

type Mode = "idle" | "set" | "confirm" | "remove"

export function PinSetup() {
  const t = useTheme()
  const insets = useSafeAreaInsets()

  const [pinExists, setPinExists] = useState(false)
  const [bioAvailable, setBioAvailable] = useState(false)
  const [bioEnabled, setBioEnabled] = useState(false)
  const [mode, setMode] = useState<Mode>("idle")
  const [pin, setPinValue] = useState("")
  const [confirm, setConfirm] = useState("")
  const [entry, setEntry] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const refresh = async () => {
    const [exists, available, enabled] = await Promise.all([
      hasPin(),
      isBiometricAvailable(),
      isBiometricEnabled(),
    ])
    setPinExists(exists)
    setBioAvailable(available)
    setBioEnabled(enabled)
  }

  useEffect(() => {
    void refresh()
  }, [])

  const flash = (msg: string) => {
    setSuccess(msg)
    setTimeout(() => setSuccess(""), 2000)
  }

  const closeModal = () => {
    setMode("idle")
    setPinValue("")
    setConfirm("")
    setEntry("")
    setError("")
  }

  const onSetChange = (v: string) => {
    setError("")
    setPinValue(v)
    if (v.length === 4) {
      const err = validatePin(v)
      if (err) {
        setError(err)
        setTimeout(() => setPinValue(""), 700)
        return
      }
      setMode("confirm")
    }
  }

  const onConfirmChange = async (v: string) => {
    setError("")
    setConfirm(v)
    if (v.length === 4) {
      if (v !== pin) {
        setError("PINs don't match")
        setTimeout(() => setConfirm(""), 700)
        return
      }
      await savePin(pin)
      closeModal()
      await refresh()
      flash("PIN set successfully")
    }
  }

  const onRemoveChange = async (v: string) => {
    setError("")
    setEntry(v)
    if (v.length === 4) {
      if (await verifyPin(v)) {
        await removePin()
        closeModal()
        await refresh()
        flash("PIN removed")
      } else {
        setError("Incorrect PIN")
        setTimeout(() => setEntry(""), 700)
      }
    }
  }

  const toggleBio = async (next: boolean) => {
    await setBiometricEnabled(next)
    setBioEnabled(next)
  }

  const modalTitle =
    mode === "set" ? "Set a new PIN" : mode === "confirm" ? "Confirm PIN" : "Enter current PIN"
  const modalHint =
    mode === "set"
      ? "Avoid sequential or repeated digits"
      : mode === "confirm"
        ? "Re-enter your PIN to confirm"
        : "Enter your PIN to remove the lock"
  const modalValue = mode === "set" ? pin : mode === "confirm" ? confirm : entry
  const modalOnChange =
    mode === "set" ? onSetChange : mode === "confirm" ? onConfirmChange : onRemoveChange

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.statusRow}>
        <Text style={[styles.status, { color: t.inkMuted }]}>
          {pinExists ? "App lock is on" : "App lock is off"}
        </Text>
        {!!success && <Text style={[styles.success, { color: t.positive }]}>{success}</Text>}
      </View>

      <View style={styles.btnRow}>
        <Pressable
          onPress={() => setMode("set")}
          style={[styles.btn, { backgroundColor: t.glass, borderColor: t.border }]}
        >
          <Text style={[styles.btnText, { color: t.ink }]}>{pinExists ? "Change PIN" : "Set PIN"}</Text>
        </Pressable>
        {pinExists && (
          <Pressable
            onPress={() => setMode("remove")}
            style={[styles.btn, { backgroundColor: t.glass, borderColor: t.border }]}
          >
            <Text style={[styles.btnText, { color: t.negative }]}>Remove</Text>
          </Pressable>
        )}
      </View>

      {pinExists && bioAvailable && (
        <Toggle
          label="Biometric unlock"
          description="Use Face ID / fingerprint to unlock"
          value={bioEnabled}
          onValueChange={toggleBio}
        />
      )}

      <Modal visible={mode !== "idle"} transparent animationType="slide" onRequestClose={closeModal}>
        <Pressable style={styles.backdrop} onPress={closeModal} />
        <View style={[styles.sheet, { backgroundColor: t.canvas, paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: t.inkFaint }]} />
          </View>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: t.ink }]}>{modalTitle}</Text>
              <Text style={[styles.hint, { color: t.inkMuted }]}>{modalHint}</Text>
            </View>
            <Pressable onPress={closeModal} style={[styles.closeBtn, { backgroundColor: t.glass }]}>
              <X size={16} color={t.ink} strokeWidth={2.5} />
            </Pressable>
          </View>

          <View style={styles.padWrap}>
            <PinPad value={modalValue} onChange={modalOnChange} error={!!error} />
            {!!error && <Text style={[styles.error, { color: t.negative }]}>{error}</Text>}
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  status: { fontSize: 13 },
  success: { fontSize: 12, fontWeight: "600" },
  btnRow: { flexDirection: "row", gap: 10 },
  btn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  btnText: { fontSize: 14, fontWeight: "600" },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  handleWrap: { alignItems: "center", paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, opacity: 0.5 },
  header: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 20, paddingVertical: 14, gap: 12 },
  title: { fontSize: 18, fontWeight: "700" },
  hint: { fontSize: 13, marginTop: 2 },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  padWrap: { alignItems: "center", paddingTop: 12, paddingBottom: 16, gap: 16 },
  error: { fontSize: 13, fontWeight: "500" },
})
