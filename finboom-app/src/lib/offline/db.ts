/**
 * SQLite-backed offline store (React Native swap for the web's IndexedDB).
 *
 * Exposes the exact same surface the rest of the offline layer expects
 * (getAll/getById/put/putAll/bulkPut/remove/getMeta/setMeta/clearAllStores)
 * so `queue.ts`, `data.ts`, and `sync.ts` port over unchanged. All records are
 * stored as JSON in a single `records(store, key, json)` table keyed by the
 * store's natural key (id / queue_id / key).
 */

import * as SQLite from "expo-sqlite"

// Single source of truth for the user-data tables synced offline. Mirrors the
// web db.ts registry so the data router and sync puller derive their table list
// from one place.
export const DATA_STORES = [
  "assets",
  "liabilities",
  "transactions",
  "goals",
  "budgets",
  "snapshots",
  "parties",
  "party_transactions",
  "profiles",
  "health_checks",
  "sips",
  "accounts",
  "sip_payments",
  "feature_ideas",
] as const

export type DataStore = (typeof DATA_STORES)[number]

const STORES = [
  ...DATA_STORES,
  "_queue", // mutation queue for offline writes
  "_meta", // metadata (last sync timestamps, etc.)
] as const

export type StoreName = (typeof STORES)[number]

/** Natural key field for each store (matches the web IndexedDB keyPaths). */
function keyField(store: StoreName): string {
  return store === "_queue" ? "queue_id" : store === "_meta" ? "key" : "id"
}

function keyOf(store: StoreName, record: unknown): string {
  return String((record as Record<string, unknown>)[keyField(store)])
}

let dbInstance: SQLite.SQLiteDatabase | null = null

function getDB(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync("finboom-offline.db")
    dbInstance.execSync(
      "CREATE TABLE IF NOT EXISTS records (store TEXT NOT NULL, key TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (store, key));"
    )
  }
  return dbInstance
}

// SQLite allows one transaction at a time per connection, and withTransactionAsync does not queue: the
// sync pulls several tables in parallel, so overlapping calls failed with "cannot start a transaction
// within a transaction" and those tables were silently not saved. Run them strictly one after another.
let txQueue: Promise<unknown> = Promise.resolve()
function inTransaction(work: (db: SQLite.SQLiteDatabase) => Promise<void>): Promise<void> {
  const db = getDB()
  const run = txQueue.then(() => db.withTransactionAsync(() => work(db)))
  txQueue = run.catch(() => {}) // one failure must not block the writes queued behind it
  return run
}

/** Get all records from a store */
export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = getDB()
  const rows = await db.getAllAsync<{ json: string }>(
    "SELECT json FROM records WHERE store = ?",
    [store]
  )
  return rows.map((r) => JSON.parse(r.json) as T)
}

/** Get a single record by id */
export async function getById<T>(store: StoreName, id: string): Promise<T | undefined> {
  const db = getDB()
  const row = await db.getFirstAsync<{ json: string }>(
    "SELECT json FROM records WHERE store = ? AND key = ?",
    [store, id]
  )
  return row ? (JSON.parse(row.json) as T) : undefined
}

/** Put (upsert) a single record */
export async function put<T>(store: StoreName, record: T): Promise<void> {
  const db = getDB()
  await db.runAsync(
    "INSERT OR REPLACE INTO records (store, key, json) VALUES (?, ?, ?)",
    [store, keyOf(store, record), JSON.stringify(record)]
  )
}

/** Put multiple records (bulk upsert), clearing old data first.
 *  Use for FULL pulls only — it replaces the entire store. */
export async function putAll<T>(store: StoreName, records: T[]): Promise<void> {
  await inTransaction(async (db) => {
    await db.runAsync("DELETE FROM records WHERE store = ?", [store])
    for (const record of records) {
      await db.runAsync(
        "INSERT OR REPLACE INTO records (store, key, json) VALUES (?, ?, ?)",
        [store, keyOf(store, record), JSON.stringify(record)]
      )
    }
  })
}

/** Merge multiple records into a store WITHOUT clearing existing rows.
 *  Used for delta sync so unchanged rows are preserved. */
export async function bulkPut<T>(store: StoreName, records: T[]): Promise<void> {
  await inTransaction(async (db) => {
    for (const record of records) {
      await db.runAsync(
        "INSERT OR REPLACE INTO records (store, key, json) VALUES (?, ?, ?)",
        [store, keyOf(store, record), JSON.stringify(record)]
      )
    }
  })
}

/** Wipe every store (data + queue + meta). Used when the signed-in user
 *  changes so one account's cached data never leaks into another's session. */
export async function clearAllStores(): Promise<void> {
  const db = getDB()
  await db.runAsync("DELETE FROM records")
}

/** Delete a record by id */
export async function remove(store: StoreName, id: string): Promise<void> {
  const db = getDB()
  await db.runAsync("DELETE FROM records WHERE store = ? AND key = ?", [store, id])
}

/** Get a meta value */
export async function getMeta(key: string): Promise<string | null> {
  const record = await getById<{ key: string; value: string }>("_meta", key)
  return record?.value ?? null
}

/** Set a meta value */
export async function setMeta(key: string, value: string): Promise<void> {
  await put("_meta", { key, value })
}
