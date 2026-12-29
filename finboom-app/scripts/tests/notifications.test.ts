// The notification bell's helpers: hidden (cleared) alerts, unread count, "5h ago" wording.
import { timeAgo, unreadCount, visibleNotifications } from "./notifications.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }
const now = Date.parse("2026-12-30T12:00:00Z")
const rows: any[] = [{ id: "a", read: false }, { id: "b", read: true }, { id: "c", read: false, hidden: true }]
ok("cleared (hidden) alerts are not shown", visibleNotifications(rows).length === 2)
ok("hidden alerts are not counted as unread", unreadCount(rows) === 1)
ok("just now", timeAgo("2026-12-30T11:59:40Z", now) === "just now")
ok("minutes", timeAgo("2026-12-30T11:15:00Z", now) === "45m ago")
ok("hours", timeAgo("2026-12-30T07:00:00Z", now) === "5h ago")
ok("days", timeAgo("2026-12-27T12:00:00Z", now) === "3d ago")
process.exit(bad ? 1 : 0)
