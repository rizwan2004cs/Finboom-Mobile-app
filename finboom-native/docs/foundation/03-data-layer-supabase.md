# Data Layer & Supabase Client

How the Supabase client, the ported offline engine, and TanStack Query fit
together. See `docs/architecture/02-offline-first-sync.md` for the engine
internals.

## Supabase client (React Native)

```ts
import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,   // no URL-based auth on native
    },
    // Forward the Clerk session token so Postgres RLS sees auth.jwt()->>'sub'
    accessToken: async () => (await getClerkToken()) ?? null,
  },
);
```

`getClerkToken()` mirrors the web client (`src/utils/supabase/client.ts`):
return the active Clerk session token, or `null` if unavailable.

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
```

## DoD

A signed-in user's data loads from Supabase into SQLite, renders via TanStack
Query, and remains readable + writable offline with correct sync on reconnect.
