# System Architecture

## Layers

```mermaid
flowchart TD
  subgraph app [React Native App - Expo]
    Screens["Screens (Expo Router + NativeWind)"]
    Hooks["Hooks (useProfile, useCurrency, useAuth)"]
    Query["TanStack Query"]
    DataLayer["Data layer (fetchTable / insertRow / updateRow / deleteRow)"]
    Sqlite[("expo-sqlite (cache + _queue + _meta)")]
    Sync["Sync engine (replay + delta pull)"]
    NetInfo["NetInfo + AppState"]
    Logic["Reused TS (finance, types)"]
  end
  subgraph backend [Existing backend - unchanged]
    Clerk["Clerk"]
    Supa[("Supabase Postgres + RLS")]
    Cron["Vercel cron + API routes"]
  end
  Screens --> Hooks --> Query --> DataLayer
  Screens --> Logic
  DataLayer --> Sqlite
  DataLayer --> Sync
  Sync --> Sqlite
  Sync <--> Supa
  NetInfo --> Sync
  Screens --> Clerk
  Clerk -->|"JWT sub claim"| Supa
  Cron -->|"push"| app
```

## Responsibilities

- **Screens / Hooks**: presentation and view state. Hooks mirror the web app's
  `use-profile`, `use-currency`, and an offline-aware `use-auth`.
- **TanStack Query**: caches query results in memory, handles loading/refetch,
  and triggers mutations. Query functions call the data layer.
- **Data layer**: the offline-first router. Reads return SQLite immediately and
  refresh from Supabase when online; writes update SQLite and either hit
  Supabase (online) or enqueue (offline). Direct port of
  `src/lib/offline/data.ts`.
- **expo-sqlite**: durable local store - one table per synced entity, plus
  `_queue` (pending mutations) and `_meta` (sync timestamps, current user).
- **Sync engine**: replays the mutation queue in order, then delta-pulls each
  table by `updated_at`. Direct port of `src/lib/offline/sync.ts`.
- **NetInfo + AppState**: connectivity + lifecycle signals that drive automatic
  sync (replace the browser's `online`/`offline` events).
- **Reused TS**: finance calculations and shared types, copied unchanged.

## Read path (offline-first)

1. Screen calls a TanStack Query whose `queryFn` calls `fetchTable(table, userId)`.
2. `fetchTable` returns SQLite rows instantly (so the UI paints offline).
3. If online, it fetches from Supabase, replaces the local cache, and the query
   re-renders with fresh data.

## Write path (optimistic + queued)

1. Screen calls `insertRow` / `updateRow` / `deleteRow`.
2. The row is written to SQLite immediately and the UI updates optimistically.
3. If online, the write goes to Supabase; on success the canonical row replaces
   the local copy.
4. If offline (or the network fails transiently), the mutation is appended to
   `_queue` and replayed by the sync engine on reconnect.
5. Permanent server rejections (RLS/constraint errors) are surfaced as errors,
   never queued (they would loop forever).

## Auth + RLS

The app sends the Clerk session token with every Supabase request via the
client's `accessToken` option. Postgres RLS policies compare
`auth.jwt() ->> 'sub'` to each row's `user_id` (see `docs/architecture/03-data-model.md`
and the main repo `supabase/schema.sql`). The client-side `user_id` filter is a
convenience, not the security boundary.

## Server automation (unchanged)

Vercel cron jobs continue to create notifications, monthly snapshots, weekly
summaries, exchange rates, and blog posts. The native app consumes notifications
via push (see `docs/native/01-push-notifications.md`) and reads the rows those
jobs write (e.g. snapshots) through the normal sync path.
