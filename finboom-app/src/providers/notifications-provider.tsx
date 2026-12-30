// One shared copy of the user's notifications, so every screen's header bell shows the same count
// without each screen polling. Mirrors the website's bell: ask the server to generate any new alerts
// (POST /api/notifications/check), then read the notifications table, refreshing every minute and
// whenever the app comes back to the foreground.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { AppState } from "react-native"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { createClient } from "@/supabase/client"
import { useUser } from "@/hooks/use-auth"
import { unreadCount, visibleNotifications } from "@/lib/notifications"
import type { AppNotification } from "@/lib/types"

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""
const POLL_MS = 60_000
/** The server only needs asking now and then: alerts are about bills and budgets, not chat. */
const CHECK_MS = 15 * 60_000

interface Value {
  notifications: AppNotification[]
  unread: number
  refresh: () => Promise<void>
  markRead: (id: string) => Promise<void>
  markAllRead: () => Promise<void>
  clearAll: () => Promise<void>
}

const Ctx = createContext<Value>({
  notifications: [],
  unread: 0,
  refresh: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
  clearAll: async () => {},
})

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useUser()
  const { getToken } = useClerkAuth()
  const [rows, setRows] = useState<AppNotification[]>([])
  const inFlight = useRef<Promise<void> | null>(null)
  const lastCheck = useRef<{ userId: string; at: number } | null>(null)
  const userId = user?.id
  // Clerk's getToken changes identity on every render; keep the latest in a ref so effects and callbacks
  // that use it stay stable (otherwise the polling effect below re-runs on every render).
  const getTokenRef = useRef(getToken)
  getTokenRef.current = getToken

  const load = useCallback(async () => {
    if (!userId) return
    const { data } = await createClient()
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30)
    if (data) setRows(visibleNotifications(data as AppNotification[]))
  }, [userId])

  // Best-effort: new alerts are generated server-side; a failure just means we show what exists.
  const check = useCallback(async () => {
    if (!API_BASE || !userId) return
    const last = lastCheck.current
    if (last?.userId === userId && Date.now() - last.at < CHECK_MS) return
    try {
      const token = await getTokenRef.current()
      if (!token) return
      // Recorded before the call, so a failing server isn't asked again at once.
      lastCheck.current = { userId, at: Date.now() }
      await fetch(`${API_BASE.replace(/\/$/, "")}/api/notifications/check`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
    } catch {
      // offline
    }
  }, [userId])

  const refresh = useCallback(async () => {
    if (inFlight.current) return inFlight.current
    const p = (async () => {
      await check()
      await load().catch(() => {})
    })()
    inFlight.current = p
    try {
      await p
    } finally {
      inFlight.current = null
    }
  }, [check, load])

  useEffect(() => {
    if (!userId) {
      // Only change state when there is something to clear, so signed-out renders don't loop.
      setRows((prev) => (prev.length ? [] : prev))
      return
    }
    refresh()
    const timer = setInterval(() => load().catch(() => {}), POLL_MS)
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh()
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [userId, refresh, load])

  const markRead = useCallback(async (id: string) => {
    setRows((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
    await createClient().from("notifications").update({ read: true }).eq("id", id)
  }, [])

  const markAllRead = useCallback(async () => {
    if (!userId) return
    setRows((prev) => prev.map((n) => ({ ...n, read: true })))
    await createClient().from("notifications").update({ read: true }).eq("user_id", userId).eq("read", false)
  }, [userId])

  // Hide (tombstone) instead of deleting so the dedupe rows survive and alerts are not recreated.
  const clearAll = useCallback(async () => {
    if (!userId) return
    setRows([])
    const { error } = await createClient()
      .from("notifications")
      .update({ hidden: true })
      .eq("user_id", userId)
      .eq("hidden", false)
    if (error) await createClient().from("notifications").delete().eq("user_id", userId)
  }, [userId])

  return (
    <Ctx.Provider value={{ notifications: rows, unread: unreadCount(rows), refresh, markRead, markAllRead, clearAll }}>
      {children}
    </Ctx.Provider>
  )
}

export function useNotifications() {
  return useContext(Ctx)
}
