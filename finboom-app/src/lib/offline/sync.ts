/**
 * Sync manager: replays queued mutations when online and pulls fresh data.
 * Listens for connectivity + app-foreground events and triggers sync.
 *
 * Ported from the web sync engine. Platform swaps:
 *  - `navigator.onLine`                  -> `isOnline()` (NetInfo, ./net)
 *  - `window.addEventListener("online")` -> NetInfo + AppState listeners
 */

import { AppState } from "react-native"
import NetInfo from "@react-native-community/netinfo"
import { createClient } from "@/supabase/client"
import { getQueue, dequeue, setRetries, type QueuedMutation } from "./queue"
import { PREVIEW } from "@/dev/preview"
import { putAll, bulkPut, clearAllStores, setMeta, getMeta, DATA_STORES, type DataStore } from "./db"
import { isOnline } from "./net"

type SyncListener = (status: "syncing" | "synced" | "error" | "offline" | "online") => void

const listeners = new Set<SyncListener>()
let syncing = false
let lastSyncAttempt = 0
let retryTimer: ReturnType<typeof setTimeout> | null = null
let retryCount = 0
const SYNC_COOLDOWN = 5_000 // 5 seconds between sync attempts
const MAX_RETRIES = 3
const RETRY_DELAYS = [3_000, 8_000, 20_000] // escalating retry delays
// How many times a single mutation may fail to replay before we discard it.
const MAX_REPLAY_ATTEMPTS = 3

export function onSyncStatus(fn: SyncListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function notify(status: "syncing" | "synced" | "error" | "offline" | "online") {
  listeners.forEach(fn => fn(status))
}

/** Replay a single queued mutation against Supabase */
async function replayMutation(m: QueuedMutation): Promise<boolean> {
  const supabase = createClient()
  try {
    let query

    if (m.operation === "insert") {
      query = supabase.from(m.table).insert(m.data)
    } else if (m.operation === "update") {
      query = supabase.from(m.table).update(m.data)
      for (const [key, val] of Object.entries(m.match)) {
        query = query.eq(key, val as string)
      }
    } else if (m.operation === "delete") {
      query = supabase.from(m.table).delete()
      for (const [key, val] of Object.entries(m.match)) {
        query = query.eq(key, val as string)
      }
    }

    if (query) {
      const { error } = await query
      if (error) {
        console.error(`[sync] Failed to replay ${m.operation} on ${m.table}:`, error)
        return false
      }
    }
    return true
  } catch {
    return false
  }
}

/** Replay all queued mutations in order. */
export async function replayQueue(): Promise<{ success: number; failed: number; dropped: number }> {
  if (PREVIEW) return { success: 0, failed: 0, dropped: 0 }
  const queue = await getQueue()
  let success = 0
  let failed = 0
  let dropped = 0

  for (const mutation of queue) {
    const ok = await replayMutation(mutation)
    if (ok) {
      await dequeue(mutation.queue_id)
      success++
      continue
    }

    const attempts = (mutation.retries ?? 0) + 1
    if (attempts >= MAX_REPLAY_ATTEMPTS) {
      // Poison mutation: drop it so the rest of the queue can sync.
      console.warn(`[sync] Dropping mutation after ${attempts} failed attempts:`, mutation)
      await dequeue(mutation.queue_id)
      dropped++
      continue
    }

    // Not exhausted yet — persist the bumped count, then stop to preserve order.
    await setRetries(mutation, attempts)
    failed++
    break
  }

  return { success, failed, dropped }
}

// Per-table pull tweaks (ordering / row caps). Everything else uses defaults.
const PULL_OVERRIDES: Partial<
  Record<DataStore, { order?: { column: string; ascending: boolean }; limit?: number }>
> = {
  snapshots: { order: { column: "snapshot_date", ascending: false }, limit: 60 },
}

// How often to force a FULL pull (instead of an incremental delta).
const FULL_REFRESH_INTERVAL = 6 * 60 * 60 * 1000 // 6 hours

export async function pullAllData(userId: string): Promise<void> {
  const supabase = createClient()

  const tables = DATA_STORES.map((name) => ({
    table: name,
    store: name,
    ...PULL_OVERRIDES[name],
  }))

  const syncStart = new Date().toISOString()
  const lastFull = await getMeta("lastFullSync")
  const forceFull =
    !lastFull || Date.now() - new Date(lastFull).getTime() > FULL_REFRESH_INTERVAL

  // Fetch in batches of 3 to avoid exhausting connections
  for (let i = 0; i < tables.length; i += 3) {
    const batch = tables.slice(i, i + 3)
    const results = await Promise.allSettled(
      batch.map(async ({ table, store, order, limit }) => {
        const lastTableSync = await getMeta(`lastSync_${table}`)
        const isFullPull = forceFull || !lastTableSync
        let query = supabase.from(table).select("*").eq("user_id", userId)

        if (!isFullPull && lastTableSync) {
          query = query.gte("updated_at", lastTableSync)
        }

        if (order) query = query.order(order.column, { ascending: order.ascending })
        if (isFullPull && limit) query = query.limit(limit)
        const { data, error } = await query
        if (error) throw error

        if (isFullPull) {
          await putAll(store, data || [])
        } else if (data && data.length > 0) {
          await bulkPut(store, data)
        }
        await setMeta(`lastSync_${table}`, syncStart)
      })
    )

    const failed = results.filter(r => r.status === "rejected")
    if (failed.length > 0) {
      console.warn("[sync] Some tables failed to pull:", failed)
    }
  }

  await setMeta("lastSync", syncStart)
  if (forceFull) await setMeta("lastFullSync", syncStart)
}

/** Full sync: replay queue → pull fresh data */
export async function fullSync(userId: string): Promise<void> {
  // Dev preview uses made-up local data and must never touch (or clear) anything, so it never syncs.
  if (PREVIEW) return
  if (syncing) return
  const now = Date.now()
  if (now - lastSyncAttempt < SYNC_COOLDOWN) return
  lastSyncAttempt = now
  syncing = true
  notify("syncing")

  try {
    // Guard against account switches on a shared device.
    const cachedUser = await getMeta("userId")
    if (cachedUser && cachedUser !== userId) {
      await clearAllStores()
    }
    await setMeta("userId", userId)

    const { failed, dropped } = await replayQueue()
    if (dropped > 0) {
      console.warn(`[sync] Discarded ${dropped} change(s) the server kept rejecting`)
    }
    if (failed > 0) {
      notify("error")
      syncing = false
      scheduleRetry(userId)
      return
    }

    await pullAllData(userId)
    notify("synced")
    retryCount = 0
  } catch (err) {
    console.error("[sync] Full sync failed:", err)
    notify("error")
    scheduleRetry(userId)
  } finally {
    syncing = false
  }
}

/** Schedule an automatic retry with backoff */
function scheduleRetry(userId: string) {
  if (retryTimer) clearTimeout(retryTimer)
  if (retryCount >= MAX_RETRIES) {
    retryCount = 0
    return
  }
  const delay = RETRY_DELAYS[retryCount] || RETRY_DELAYS[RETRY_DELAYS.length - 1]
  retryCount++
  retryTimer = setTimeout(() => {
    if (isOnline()) {
      lastSyncAttempt = 0 // reset cooldown for retry
      fullSync(userId)
    }
  }, delay)
}

/** Set up connectivity + foreground listeners. Returns cleanup fn. */
export function setupConnectivityListeners(userId: string): () => void {
  let wasOnline = isOnline()

  const netSub = NetInfo.addEventListener((state) => {
    const nowOnline = state.isConnected !== false && state.isInternetReachable !== false
    if (nowOnline && !wasOnline) {
      notify("online")
      // Delay sync slightly — network may not be fully ready yet
      setTimeout(() => {
        if (isOnline()) fullSync(userId)
      }, 1500)
    } else if (!nowOnline && wasOnline) {
      notify("offline")
    }
    wasOnline = nowOnline
  })

  const appSub = AppState.addEventListener("change", (next) => {
    if (next === "active" && isOnline()) {
      fullSync(userId)
    }
  })

  if (!isOnline()) {
    notify("offline")
  }

  return () => {
    netSub()
    appSub.remove()
    if (retryTimer) clearTimeout(retryTimer)
  }
}
