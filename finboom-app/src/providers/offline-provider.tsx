// Drives the offline sync engine: runs an initial full sync once the user is
// known, wires connectivity/foreground listeners, exposes sync status +
// pending-write count, and invalidates the Query cache after each successful
// sync so screens repaint with freshly-pulled data.

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useUser } from "@/hooks/use-auth"
import { PREVIEW, seedPreviewData } from "@/dev/preview"
import {
  fullSync,
  onSyncStatus,
  setupConnectivityListeners,
  getPendingCount,
  isOnline,
} from "@/lib/offline"

type SyncStatus = "idle" | "syncing" | "synced" | "error" | "offline"

interface OfflineContextValue {
  status: SyncStatus
  online: boolean
  pendingCount: number
  triggerSync: () => void
}

const OfflineContext = createContext<OfflineContextValue>({
  status: "idle",
  online: true,
  pendingCount: 0,
  triggerSync: () => {},
})

export function OfflineProvider({ children }: { children: ReactNode }) {
  const { user } = useUser()
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<SyncStatus>("idle")
  const [online, setOnline] = useState(isOnline())
  const [pendingCount, setPendingCount] = useState(0)
  const [seeded, setSeeded] = useState(!PREVIEW)

  useEffect(() => {
    if (PREVIEW) seedPreviewData().finally(() => setSeeded(true))
  }, [])

  const refreshPending = useCallback(() => {
    getPendingCount().then(setPendingCount).catch(() => {})
  }, [])

  const triggerSync = useCallback(() => {
    if (user?.id) fullSync(user.id)
  }, [user?.id])

  // Subscribe to sync status; invalidate queries when a sync completes.
  useEffect(() => {
    const unsub = onSyncStatus((s) => {
      if (s === "online") {
        setOnline(true)
        return
      }
      if (s === "offline") {
        setOnline(false)
        setStatus("offline")
        return
      }
      setStatus(s)
      if (s === "synced") {
        setOnline(true)
        queryClient.invalidateQueries()
      }
      refreshPending()
    })
    return unsub
  }, [queryClient, refreshPending])

  // Initial sync + connectivity listeners once the user is known.
  useEffect(() => {
    if (!user?.id || PREVIEW) return
    refreshPending()
    const cleanup = setupConnectivityListeners(user.id)
    fullSync(user.id)
    return cleanup
  }, [user?.id, refreshPending])

  if (!seeded) return null

  return (
    <OfflineContext.Provider value={{ status, online, pendingCount, triggerSync }}>
      {children}
    </OfflineContext.Provider>
  )
}

export function useOffline() {
  return useContext(OfflineContext)
}
