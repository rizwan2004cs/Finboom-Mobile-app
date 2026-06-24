# Data Layer & Supabase Client

How the Supabase client, the ported offline engine, and TanStack Query fit
together. See `docs/architecture/02-offline-first-sync.md` for the engine
internals.

## Supabase client (React Native)

```ts
import "react-native-url-polyfill/auto"; // supabase-js needs a URL polyfill on RN
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    // Clerk is the identity provider. With `accessToken`, supabase-js runs in
    // third-party-auth mode: it does NOT manage its own session, so the `auth`
    // block (storage / autoRefreshToken / persistSession) must be omitted -
    // those options are ignored here and `supabase.auth.*` methods will throw.
    // Token lifecycle (refresh, expiry) is entirely Clerk's responsibility.
    accessToken: async () => (await getClerkToken()) ?? null,
  },
);
```

`getClerkToken()` mirrors the web client (`src/utils/supabase/client.ts`):
return the active Clerk session token, or `null` if unavailable. Because Clerk
owns refresh, return a *fresh* token each call (Clerk's `getToken()` caches and
refreshes internally) rather than a stored copy.

> Note: `react-native-url-polyfill` must be installed and imported before
> `createClient`. AsyncStorage is **not** needed by this client (no Supabase
> session is persisted); it is still used elsewhere (active profile id, etc.).

Env: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Ported offline modules

Create `src/offline/` in the app and port these (signatures unchanged):

- `sqlite.ts` - the `expo-sqlite` implementation of the `db.ts` surface
  (`getAll`, `getById`, `put`, `putAll`, `bulkPut`, `remove`, `clearAllStores`,
  `getMeta`, `setMeta`).
- `queue.ts` - copied almost verbatim from `src/lib/offline/queue.ts`.
- `data.ts` - copied from `src/lib/offline/data.ts`; change `isOnline()` to the
  async NetInfo version and `await` it.
- `sync.ts` - copied from `src/lib/offline/sync.ts`; swap connectivity listeners
  for NetInfo + AppState.

## Offline provider (mirrors src/components/offline-provider.tsx)

A context provider that, when a user is present:

- Calls `setupConnectivityListeners(user.id)` and an initial `fullSync(user.id)`.
- Exposes `triggerSync()`, `pendingCount`, and the current sync status for a
  small offline/sync indicator in the UI.

No service-worker logic is needed (that was web-only); native handles background
differently and sync runs on foreground via AppState.

## TanStack Query wiring

- `QueryClientProvider` near the root.
- Query keys: `[table, userId, profileId?]`. `queryFn` calls
  `fetchTable(table, userId, options)`.
- Mutations call `insertRow`/`updateRow`/`deleteRow`, then invalidate the
  relevant keys (and optionally optimistic-update the cache, since the data
  layer already writes SQLite synchronously).
- Reuse the web hook patterns in `src/hooks/use-offline-query.ts` and
  `use-offline-mutation.ts` as a starting point.

### Background sync must invalidate the Query cache (important)

The sync engine writes SQLite directly (`putAll`/`bulkPut`) and TanStack Query
does not know those rows changed, so a background `fullSync` will not repaint the
UI on its own. Bridge the two: when sync finishes a pull, invalidate affected
keys.

- Simplest: on the `synced` status transition, call
  `queryClient.invalidateQueries()` (invalidate-all) from the OfflineProvider.
- Finer-grained: have `pullAllData` report which tables changed and invalidate
  only `[table]` keys (e.g. `queryClient.invalidateQueries({ queryKey: [table] })`).

Without this, freshly pulled server data only appears after a manual refetch
(navigation, pull-to-refresh), which looks like a stale-data bug.

## Provider order (app/_layout.tsx)

```
ClerkProvider
  QueryClientProvider
    OfflineProvider
      ProfileProvider        // port src/hooks/use-profile.tsx
        CurrencyProvider     // port src/hooks/use-currency.tsx
          ThemeProvider
            <Slot />         // Expo Router
```

## Env summary

```
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Base URL of the deployed web app, used for endpoints the app calls directly
# (push device registration, account deletion). No trailing slash.
EXPO_PUBLIC_API_BASE_URL=https://<your-domain>
```

`EXPO_PUBLIC_API_BASE_URL` is the `API_BASE` referenced by
`docs/native/01-push-notifications.md` and the account-deletion flow in
`docs/features/02-screens-spec.md`. Those web API routes are called
cross-origin from the app, so ensure they permit the app's requests (CORS /
`Authorization` header) - see `docs/backend/01-main-repo-changes.md`.

## DoD

A signed-in user's data loads from Supabase into SQLite, renders via TanStack
Query, and remains readable + writable offline with correct sync on reconnect.
