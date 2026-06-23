# Offline-First & Sync

This is the heart of the app. We port the web app's proven engine
(`src/lib/offline/`) and swap only two things:

- **Storage**: IndexedDB -> `expo-sqlite`.
- **Connectivity**: `navigator.onLine` + window `online`/`offline` events ->
  `@react-native-community/netinfo` + React Native `AppState`.

Everything else - the data router, the mutation queue, delta sync, retry/poison
handling, the account-switch wipe - is copied with minimal edits.

## Local database design

One SQLite table per synced entity, mirroring the web `DATA_STORES` registry in
`src/lib/offline/db.ts`:

`assets, liabilities, transactions, goals, budgets, snapshots, parties,
party_transactions, profiles, health_checks, sips`

Plus two system tables:

- `_queue` - pending offline mutations.
- `_meta` - key/value (sync timestamps, current user id).

### Recommended schema strategy

Store each entity row as JSON in a single `data` column, keyed by `id`, with an
extracted `updated_at` column for delta queries. This keeps the port faithful to
the IndexedDB object-store model and avoids re-declaring every column twice.

```sql
-- one per entity (example: assets)
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  updated_at TEXT,
  data TEXT NOT NULL            -- JSON.stringify(row)
);
CREATE INDEX IF NOT EXISTS idx_assets_updated_at ON assets(updated_at);

CREATE TABLE IF NOT EXISTS _queue (
  queue_id TEXT PRIMARY KEY,
  table_name TEXT NOT NULL,
  operation TEXT NOT NULL,      -- 'insert' | 'update' | 'delete'
  data TEXT NOT NULL,           -- JSON
  match TEXT NOT NULL,          -- JSON (eq filters for update/delete)
  created_at INTEGER NOT NULL,
  retries INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS _meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
```

> Alternative: declare real typed columns per table. More boilerplate, but lets
> you query/sort in SQL. The JSON approach is simpler and matches the existing
> code's shape (filter/sort already happen in JS in the offline branch of
> `fetchTable`).

## Function surface to port

Keep the exact signatures from the web app so the data layer and screens port
without changes:

From `db.ts`:
`getAll`, `getById`, `put`, `putAll` (full replace), `bulkPut` (merge),
`remove`, `clearAllStores`, `getMeta`, `setMeta`.

From `queue.ts`:
`enqueue`, `getQueue` (ordered by `created_at`), `dequeue`, `setRetries`,
`getPendingCount`. The `QueuedMutation` shape is unchanged:

```ts
interface QueuedMutation {
  queue_id: string
  table: string
  operation: "insert" | "update" | "delete"
  data: Record<string, unknown>
  match: Record<string, unknown>
  created_at: number
  retries: number
}
```

From `data.ts` (copy almost verbatim):
`fetchTable`, `insertRow`, `updateRow`, `deleteRow`. Only change the `isOnline()`
helper to use NetInfo and keep the same permanent-vs-transient error logic
(`isPermanentError` -> queue only transient/network failures).

## Sync algorithm (ported from sync.ts)

`fullSync(userId)`:

1. If the cached `_meta.userId` differs from `userId`, `clearAllStores()` first
   (account-switch guard on shared devices).
2. `replayQueue()` - replay mutations in `created_at` order:
   - success -> dequeue.
   - failure -> bump `retries`; if `>= 3` drop it as "poison" and continue;
     otherwise stop to preserve ordering and retry next sync.
3. `pullAllData(userId)` - per table:
   - Full pull if no `lastSync_<table>` or last full pull older than 6 hours;
     otherwise delta pull (`gte('updated_at', lastTableSync)`).
   - Full pull -> `putAll` (replaces store; prunes server-side deletes).
   - Delta pull -> `bulkPut` (merge changed rows only).
   - `snapshots` override: order by `snapshot_date` desc, limit 60 on full pull.
   - Fetch in batches of 3 tables to limit concurrent connections.
4. Notify status listeners (`syncing | synced | error | offline | online`).

Constants to keep: `SYNC_COOLDOWN = 5s`, `RETRY_DELAYS = [3s, 8s, 20s]`,
`MAX_RETRIES = 3`, `MAX_REPLAY_ATTEMPTS = 3`, `FULL_REFRESH_INTERVAL = 6h`.

## Connectivity triggers (the RN swap)

Replace `setupConnectivityListeners` with NetInfo + AppState:

```ts
import NetInfo from "@react-native-community/netinfo";
import { AppState } from "react-native";

export function setupConnectivityListeners(userId: string): () => void {
  const unsubNet = NetInfo.addEventListener((state) => {
    if (state.isConnected) {
      notify("online");
      setTimeout(() => fullSync(userId), 1500); // let the link settle
    } else {
      notify("offline");
    }
  });
  const sub = AppState.addEventListener("change", (s) => {
    if (s === "active") fullSync(userId); // sync on foreground
  });
  return () => { unsubNet(); sub.remove(); };
}

async function isOnline(): Promise<boolean> {
  const s = await NetInfo.fetch();
  return Boolean(s.isConnected);
}
```

Note: `isOnline()` becomes async (NetInfo is promise-based), so the data layer's
synchronous `isOnline()` calls become `await isOnline()`. This is the only
signature change versus the web port.

## Initial sync UX

On first login, run a full pull before showing the dashboard (or show a skeleton
that fills in as batches land). After that, the app opens instantly from SQLite
and syncs in the background.

## Testing checklist

- Airplane mode: create/edit/delete works; UI updates; reconnect syncs once.
- No duplicate rows after an offline insert syncs (the queued row carries its
  generated `id`, matching the web behavior).
- Switching accounts wipes the previous user's cache and queue.
- A row deleted on the web disappears locally after the next full pull.
