# Biometric / PIN App Lock

Native replacement for `src/components/pin-lock.tsx`, using
`expo-local-authentication` (Face ID / Touch ID / fingerprint) with a PIN
fallback stored in `expo-secure-store`.

## Install

`expo-local-authentication`, `expo-secure-store`.

## Capabilities

```ts
import * as LocalAuthentication from "expo-local-authentication";

export async function canUseBiometrics(): Promise<boolean> {
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return hasHardware && enrolled;
}

export async function authenticate(): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock FinBoom",
    fallbackLabel: "Use PIN",
  });
  return res.success;
}
```

## PIN fallback

- Store a hashed PIN in SecureStore (`SecureStore.setItemAsync("pin_hash", ...)`).
- On lock, offer biometric first; if it fails/unavailable, show a PIN entry that
  compares against the stored hash. Mirror the existing lock UX from
  `pin-lock.tsx` (attempts, reset, etc.).

## Lock gate

Wrap the authenticated area (the `(app)` group) in a `LockGate` that:

- Reads a "lock enabled" pref from SecureStore.
- Locks on cold start and when the app returns to foreground after being
  backgrounded longer than a threshold (e.g. 1-2 minutes). Track this with
  `AppState` and a timestamp.
- Shows a full-screen lock overlay until `authenticate()` (or PIN) succeeds.

```tsx
// app/(app)/_layout.tsx (inside the auth-gated layout)
<LockGate>
  <Stack screenOptions={{ headerShown: false }} />
</LockGate>
```

## Settings integration

In Settings (`docs/features/02-screens-spec.md` #12):

- Toggle "App Lock" on/off.
- Set/change PIN.
- Choose lock timeout.

Persist all three in SecureStore.

## DoD

With lock enabled, the app requires biometric/PIN on cold start and after
backgrounding; disabling it removes the gate.
