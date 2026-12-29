// Pure helpers for the notification bell.

import type { AppNotification } from "@/lib/types"

/** Cleared notifications stay in the table as tombstones (so they are not regenerated); hide them. */
export function visibleNotifications(rows: AppNotification[]): AppNotification[] {
  return rows.filter((n) => !n.hidden)
}

export function unreadCount(rows: AppNotification[]): number {
  return visibleNotifications(rows).filter((n) => !n.read).length
}

export function timeAgo(iso: string, now: number = Date.now()): string {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}
