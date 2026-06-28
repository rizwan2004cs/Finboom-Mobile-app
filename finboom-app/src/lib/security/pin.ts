// App-lock (PIN + biometric) primitives. React Native port of the web pin-lock:
// same 4-digit Groww-style validation and 5-attempt / 60s lockout, but the PIN
// hash and config live in expo-secure-store (hardware-backed keychain) instead
// of localStorage, and Face ID / fingerprint unlock is added via
// expo-local-authentication.

import * as SecureStore from "expo-secure-store"
import * as Crypto from "expo-crypto"
import * as LocalAuthentication from "expo-local-authentication"

const PIN_KEY = "finboom-pin"
const BIOMETRIC_KEY = "finboom-biometric"
const LOCKOUT_KEY = "finboom-pin-lockout"

export const MAX_ATTEMPTS = 5
export const LOCKOUT_DURATION = 60_000 // 1 minute

const SEQUENTIAL_ASC = ["0123", "1234", "2345", "3456", "4567", "5678", "6789"]
const SEQUENTIAL_DESC = SEQUENTIAL_ASC.map((s) => s.split("").reverse().join(""))

export function validatePin(pin: string): string | null {
  if (pin.length !== 4) return "PIN must be 4 digits"
  if (/^(\d)\1{3}$/.test(pin)) return "PIN cannot be all same digits"
  if (SEQUENTIAL_ASC.includes(pin) || SEQUENTIAL_DESC.includes(pin))
    return "PIN cannot be sequential digits"
  return null
}

async function hashPin(pin: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `fb:${pin}`)
}

export async function hasPin(): Promise<boolean> {
  return (await SecureStore.getItemAsync(PIN_KEY)) != null
}

export async function setPin(pin: string): Promise<void> {
  await SecureStore.setItemAsync(PIN_KEY, await hashPin(pin))
  await SecureStore.deleteItemAsync(LOCKOUT_KEY)
  emitChange()
}

export async function verifyPin(pin: string): Promise<boolean> {
  const saved = await SecureStore.getItemAsync(PIN_KEY)
  if (!saved) return true
  return (await hashPin(pin)) === saved
}

export async function removePin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_KEY)
  await SecureStore.deleteItemAsync(BIOMETRIC_KEY)
  await SecureStore.deleteItemAsync(LOCKOUT_KEY)
  emitChange()
}

// --- Lockout (persisted so it survives an app restart) ---
export async function getLockoutUntil(): Promise<number> {
  const raw = await SecureStore.getItemAsync(LOCKOUT_KEY)
  if (!raw) return 0
  const until = Number.parseInt(raw, 10)
  if (!Number.isFinite(until) || Date.now() >= until) {
    await SecureStore.deleteItemAsync(LOCKOUT_KEY)
    return 0
  }
  return until
}

export async function startLockout(): Promise<number> {
  const until = Date.now() + LOCKOUT_DURATION
  await SecureStore.setItemAsync(LOCKOUT_KEY, String(until))
  return until
}

export async function clearLockout(): Promise<void> {
  await SecureStore.deleteItemAsync(LOCKOUT_KEY)
}

// --- Biometrics ---
export async function isBiometricAvailable(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync()
  const enrolled = await LocalAuthentication.isEnrolledAsync()
  return hasHardware && enrolled
}

export async function isBiometricEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(BIOMETRIC_KEY)) === "1"
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (enabled) await SecureStore.setItemAsync(BIOMETRIC_KEY, "1")
  else await SecureStore.deleteItemAsync(BIOMETRIC_KEY)
  emitChange()
}

export async function authenticateBiometric(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock FinBoom",
    fallbackLabel: "Enter PIN",
    cancelLabel: "Cancel",
  })
  return result.success
}

// --- Tiny subscription so settings + lock gate react to config changes. ---
type Listener = () => void
const listeners = new Set<Listener>()
function emitChange() {
  for (const l of listeners) l()
}
export function onPinConfigChange(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
