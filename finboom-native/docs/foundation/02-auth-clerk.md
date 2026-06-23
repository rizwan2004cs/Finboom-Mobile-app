# Authentication (Clerk)

Mirror the web app's Clerk setup, including the **offline cached-identity
fallback** from `src/hooks/use-auth.tsx` so the app is usable offline.

## Install

`@clerk/clerk-expo`, `expo-secure-store`, `expo-web-browser`,
`expo-auth-session`.

## Token cache (SecureStore)

```ts
import * as SecureStore from "expo-secure-store";
import type { TokenCache } from "@clerk/clerk-expo/dist/cache";

export const tokenCache: TokenCache = {
  async getToken(key) { return SecureStore.getItemAsync(key); },
  async saveToken(key, value) { return SecureStore.setItemAsync(key, value); },
};
```

## Provider (app/_layout.tsx)

```tsx
import { ClerkProvider } from "@clerk/clerk-expo";

<ClerkProvider
  publishableKey={process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY!}
  tokenCache={tokenCache}
>
  {/* QueryProvider > OfflineProvider > ... > Slot */}
</ClerkProvider>
```

Env: `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` (publishable keys are safe to ship).

## Screens

- `(auth)/login.tsx`: `useSignIn()` for email/password; `useOAuth({ strategy:
  "oauth_google" })` + `expo-web-browser` for Google. On success
  `setActive({ session })` and route to `/(app)/dashboard`.
- `(auth)/sign-up.tsx`: `useSignUp()` with the email verification code flow.

## Auth gating

```tsx
// app/(app)/_layout.tsx
import { Redirect, Stack } from "expo-router";
import { useAuth } from "@clerk/clerk-expo";

export default function AppLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <SplashScreen />;        // or the offline fallback below
  if (!isSignedIn) return <Redirect href="/(auth)/login" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

## Offline cached-identity fallback (important)

Clerk needs the network to load. To avoid locking users out offline, port the
fallback logic from `src/hooks/use-auth.tsx`:

- When signed in and online, cache `{ id, email, firstName, ... }` to
  SecureStore/AsyncStorage.
- Provide a `useUser()` wrapper that, if Clerk hasn't loaded within a grace
  period (~4s) or the device is offline, returns the cached identity so the data
  layer still has a `user.id` and the UI shows a signed-in state.
- Clear the cache the moment Clerk reports a real signed-out state.

## Sign out

Clear everything to prevent data leaking across accounts on a shared device:

```ts
await clearCachedUser();      // remove cached identity
await clearAllStores();       // wipe offline SQLite cache + queue
await signOut();              // Clerk
router.replace("/(auth)/login");
```

## Clerk <-> Supabase

The Clerk session token is forwarded to Supabase (see
`docs/foundation/03-data-layer-supabase.md`). Confirm Clerk is registered as a
Supabase Third-Party Auth provider (main repo `docs/SECURITY-RLS-ROLLOUT.md`),
otherwise RLS-protected queries return zero rows.

## DoD

Sign in (email + Google), session persists across app restarts, offline launch
shows the cached identity, sign out wipes local data.
