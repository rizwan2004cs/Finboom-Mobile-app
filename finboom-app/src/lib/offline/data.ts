/**
 * Offline-first data layer.
 * - Reads: try Supabase first, cache to SQLite. If offline, read from SQLite.
 * - Writes: if online, write to Supabase + update SQLite. If offline, write to SQLite + enqueue for sync.
 *
 * Ported from the web data layer with three platform swaps:
 *  - `navigator.onLine`           -> `isOnline()` (NetInfo, see ./net)
 *  - `crypto.randomUUID()`        -> `Crypto.randomUUID()` (expo-crypto)
 *  - `window.dispatchEvent(...)`  -> `emitWriteError(...)` (see ./events)
 */

import * as Crypto from "expo-crypto"
import { createClient } from "@/supabase/client"
import { getAll, put, putAll, remove as idbRemove, DATA_STORES, type StoreName } from "./db"
import { enqueue, getQueue } from "./queue"
import { isOnline } from "./net"
import { emitWriteError } from "./events"

// Table name === store name for every synced table; derive the map from the
// single registry in db.ts instead of repeating the list here.
const TABLE_TO_STORE: Record<string, StoreName> = Object.fromEntries(
  DATA_STORES.map((name) => [name, name])
)

/**
 * A "permanent" error is one the server will reject on every attempt — RLS
 * denial, constraint/validation violation, unknown column, etc. PostgREST and
 * Postgres errors carry a non-empty string `code`; genuine network failures
 * (offline, aborted fetch) do not. We must NOT queue permanent errors for
 * offline replay: they would fail forever and block the whole sync queue.
 */
function isPermanentError(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code
  return typeof code === "string" && code.length > 0
}

function errorMessage(err: unknown, fallback: string): string {
  const msg = (err as { message?: unknown } | null)?.message
  return typeof msg === "string" && msg.length > 0 ? msg : fallback
}

/**
 * Broadcast a failed write so a top-level listener can surface a toast. Keeps
 * this data layer UI-agnostic (no React imports) while guaranteeing that NO
 * write fails silently — even for callers that ignore the returned `error`.
 * Returns the message so callers can write `error: reportWriteError(msg)`.
 */
function reportWriteError(message: string): string {
  emitWriteError(message)
  return message
}

// Deduplication: prevent multiple concurrent fetches for the same table+user
const inflight = new Map<string, Promise<unknown[]>>()

/**
 * Fetch all rows for a user from a table.
 * Online: fetch from Supabase, cache to SQLite, return.
 * Offline: return cached SQLite data.
 * Deduplicates concurrent requests for the same table+user.
 */
export async function fetchTable<T>(
  table: string,
  userId: string,
  options?: {
    order?: { column: string; ascending: boolean }
    limit?: number
    filters?: Array<{ column: string; op: "eq" | "gte" | "lte"; value: string | number }>
  }
): Promise<T[]> {
  const store = TABLE_TO_STORE[table]
  if (!store) throw new Error(`Unknown table: ${table}`)

  // Deduplicate concurrent requests (only for unfiltered full-table fetches)
  const dedupeKey = !options?.filters ? `${table}:${userId}` : null
  if (dedupeKey && inflight.has(dedupeKey)) {
    return inflight.get(dedupeKey) as Promise<T[]>
  }

  const promise = _fetchTableImpl<T>(table, store, userId, options)

  if (dedupeKey) {
    inflight.set(dedupeKey, promise as Promise<unknown[]>)
    promise.finally(() => inflight.delete(dedupeKey))
  }

  return promise
}

const PAGE_SIZE = 1000

async function _fetchTableImpl<T>(
  table: string,
  store: StoreName,
  userId: string,
  options?: {
    order?: { column: string; ascending: boolean }
    limit?: number
    filters?: Array<{ column: string; op: "eq" | "gte" | "lte"; value: string | number }>
  }
): Promise<T[]> {

  if (isOnline()) {
    try {
      const supabase = createClient()
      const build = () => {
        let query = supabase.from(table).select("*").eq("user_id", userId)
        for (const f of options?.filters ?? []) {
          if (f.op === "eq") query = query.eq(f.column, f.value)
          else if (f.op === "gte") query = query.gte(f.column, f.value)
          else if (f.op === "lte") query = query.lte(f.column, f.value)
        }
        if (options?.order) query = query.order(options.order.column, { ascending: options.order.ascending })
        return query
      }
      let data: unknown[] = []
      if (options?.limit) {
        const res = await build().limit(options.limit)
        if (res.error) throw res.error
        data = res.data ?? []
      } else {
        // The server returns at most a page of rows per request; read every page so balances and
        // totals never miss older entries. `id` breaks ties so pages can't overlap.
        for (let from = 0; ; from += PAGE_SIZE) {
          const res = await build().order("id").range(from, from + PAGE_SIZE - 1)
          if (res.error) throw res.error
          data.push(...(res.data ?? []))
          if ((res.data ?? []).length < PAGE_SIZE) break
        }
      }

      // Cache the fetched data in background (don't block return)
      if (!options?.filters) {
        // Never replace the cache while writes are still waiting: it would hide them.
        getQueue().then((q) => (q.length ? undefined : putAll(store, data))).catch(() => {})
      }
      return data as T[]
    } catch (err) {
      // Fall through to the cache below so filters, order and limit still apply. Returning the raw
      // store here would mix in rows from other profiles.
      console.warn(`[offline] Supabase fetch failed for ${table}, using cache:`, err)
    }
  }

  // Offline (or the fetch failed): read from cache
  let cached = await getAll<T>(store)

  // Apply client-side filters for offline
  if (options?.filters) {
    cached = cached.filter(row => {
      return options.filters!.every(f => {
        const val = (row as Record<string, unknown>)[f.column]
        if (f.op === "eq") return val === f.value
        if (f.op === "gte") return (val as string) >= (f.value as string)
        if (f.op === "lte") return (val as string) <= (f.value as string)
        return true
      })
    })
  }

  // Apply client-side ordering
  if (options?.order) {
    const { column, ascending } = options.order
    cached.sort((a, b) => {
      const va = (a as Record<string, unknown>)[column]
      const vb = (b as Record<string, unknown>)[column]
      if (va == null || vb == null) return 0
      const cmp = va < vb ? -1 : va > vb ? 1 : 0
      return ascending ? cmp : -cmp
    })
  }

  if (options?.limit) {
    cached = cached.slice(0, options.limit)
  }

  return cached
}

/**
 * Insert a row.
 * Online: Supabase + SQLite cache.
 * Offline: SQLite + enqueue.
 */
export async function insertRow<T extends { id?: string }>(
  table: string,
  data: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null; offline: boolean }> {
  const store = TABLE_TO_STORE[table]
  if (!store) return { data: null, error: reportWriteError(`Unknown table: ${table}`), offline: false }

  // Generate a temporary ID for offline inserts
  const tempId = (data.id as string) || Crypto.randomUUID()
  // created_at keeps same-day entries in order until they sync. updated_at is left to the server, so a
  // row made offline and sent later still counts as new for other devices.
  const record = { ...data, id: tempId, created_at: (data.created_at as string) || new Date().toISOString() }
  // Send our own id: if the reply is lost and the write is queued, the retry can't create a second row.
  const payload: Record<string, unknown> = { ...data, id: tempId }
  delete payload.updated_at

  if (isOnline()) {
    try {
      const supabase = createClient()
      const { data: result, error } = await supabase.from(table).insert(payload).select().single()
      if (error) throw error
      // Cache the server-returned row (with real ID)
      await put(store, result)
      return { data: result as T, error: null, offline: false }
    } catch (err) {
      if (isOnline() && isPermanentError(err)) {
        // Server rejected the write; queueing it would loop forever. Surface it.
        console.error(`[offline] Insert rejected by server for ${table}:`, err)
        return { data: null, error: reportWriteError(errorMessage(err, "Insert failed")), offline: false }
      }
      console.warn(`[offline] Insert failed for ${table}, queueing:`, err)
    }
  }

  // Offline or network failure: store locally + queue.
  // Queue the record WITH its generated id so the server inserts the same id —
  // otherwise the server would assign a new id and the next sync would create a
  // duplicate alongside this temp row.
  await put(store, record)
  await enqueue(table, "insert", { ...payload, created_at: record.created_at })
  return { data: record as unknown as T, error: null, offline: true }
}

/**
 * Update a row.
 * Online: Supabase + SQLite cache.
 * Offline: SQLite + enqueue.
 */
export async function updateRow<T>(
  table: string,
  id: string,
  data: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null; offline: boolean }> {
  const store = TABLE_TO_STORE[table]
  if (!store) return { data: null, error: reportWriteError(`Unknown table: ${table}`), offline: false }

  if (isOnline()) {
    try {
      const supabase = createClient()
      const { data: result, error } = await supabase.from(table).update(data).eq("id", id).select().single()
      if (error) throw error
      await put(store, result)
      return { data: result as T, error: null, offline: false }
    } catch (err) {
      if (isOnline() && isPermanentError(err)) {
        console.error(`[offline] Update rejected by server for ${table}/${id}:`, err)
        return { data: null, error: reportWriteError(errorMessage(err, "Update failed")), offline: false }
      }
      console.warn(`[offline] Update failed for ${table}/${id}, queueing:`, err)
    }
  }

  // Offline: update local copy + queue. Only merge into an existing cached row;
  // writing `{ ...undefined, ...data }` would persist a sparse record missing
  // required fields. The queued update still carries the change either way.
  const existing = await getAll<Record<string, unknown>>(store)
  const current = existing.find(r => r.id === id)
  const updated = current ? { ...current, ...data, id } : { ...data, id }
  if (current) await put(store, updated)
  await enqueue(table, "update", data, { id })
  return { data: updated as T, error: null, offline: true }
}

/**
 * Delete a row.
 * Online: Supabase + SQLite cache.
 * Offline: SQLite + enqueue.
 */
export async function deleteRow(
  table: string,
  id: string,
): Promise<{ error: string | null; offline: boolean }> {
  const store = TABLE_TO_STORE[table]
  if (!store) return { error: reportWriteError(`Unknown table: ${table}`), offline: false }

  if (isOnline()) {
    try {
      const supabase = createClient()
      const { error } = await supabase.from(table).delete().eq("id", id)
      if (error) throw error
      await idbRemove(store, id)
      return { error: null, offline: false }
    } catch (err) {
      if (isOnline() && isPermanentError(err)) {
        console.error(`[offline] Delete rejected by server for ${table}/${id}:`, err)
        return { error: reportWriteError(errorMessage(err, "Delete failed")), offline: false }
      }
      console.warn(`[offline] Delete failed for ${table}/${id}, queueing:`, err)
    }
  }

  // Offline: remove locally + queue
  await idbRemove(store, id)
  await enqueue(table, "delete", {}, { id })
  return { error: null, offline: true }
}
