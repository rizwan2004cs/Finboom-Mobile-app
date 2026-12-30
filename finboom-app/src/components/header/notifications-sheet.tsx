import { StyleSheet, View } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import {
  AlertTriangle, ArrowUpRight, Bell, Check, HandCoins, Repeat, Target, Trash2, Wallet, type LucideIcon,
} from "lucide-react-native"
import { Sheet } from "@/components/ui/sheet"
import { useTheme } from "@/theme"
import { useNotifications } from "@/providers/notifications-provider"
import { timeAgo } from "@/lib/notifications"
import type { AppNotification } from "@/lib/types"

const ICONS: Record<AppNotification["type"], LucideIcon> = {
  overdue_payment: AlertTriangle,
  due_approaching: HandCoins,
  goal_milestone: Target,
  large_transaction: ArrowUpRight,
  sip_reminder: Repeat,
  budget_exceeded: Wallet,
}

export function NotificationsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme()
  const { notifications, unread, markRead, markAllRead, clearAll } = useNotifications()
  const tone = (type: AppNotification["type"]) =>
    type === "overdue_payment" || type === "budget_exceeded" ? t.negative : type === "goal_milestone" ? t.positive : t.inkMuted

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Notifications"
      actions={
        <>
          {unread > 0 && (
            <Pressable onPress={markAllRead} hitSlop={8} accessibilityLabel="Mark all read">
              <Check size={18} color={t.inkMuted} />
            </Pressable>
          )}
          {notifications.length > 0 && (
            <Pressable onPress={clearAll} hitSlop={8} accessibilityLabel="Clear all">
              <Trash2 size={18} color={t.inkMuted} />
            </Pressable>
          )}
        </>
      }
    >
      {notifications.length === 0 ? (
        <View style={styles.empty}>
          <Bell size={28} color={t.inkFaint} />
          <Text style={[styles.emptyText, { color: t.inkMuted }]}>No notifications yet</Text>
        </View>
      ) : (
        notifications.map((n) => {
          const Icon = ICONS[n.type] ?? Bell
          return (
            <Pressable
              key={n.id}
              onPress={() => markRead(n.id)}
              style={[styles.row, !n.read && { backgroundColor: t.glass }]}
            >
              <View style={[styles.icon, { backgroundColor: t.glass }]}>
                <Icon size={16} color={tone(n.type)} />
              </View>
              <View style={styles.text}>
                <Text style={[styles.title, { color: t.ink }]}>{n.title}</Text>
                <Text style={[styles.body, { color: t.inkMuted }]} numberOfLines={3}>{n.body}</Text>
                <Text style={[styles.time, { color: t.inkFaint }]}>{timeAgo(n.created_at)}</Text>
              </View>
              {!n.read && <View style={[styles.dot, { backgroundColor: t.ink }]} />}
            </Pressable>
          )
        })
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  empty: { alignItems: "center", gap: 8, paddingVertical: 36 },
  emptyText: { fontSize: 13 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 12, borderRadius: 14 },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 14, fontWeight: "600" },
  body: { fontSize: 13 },
  time: { fontSize: 11, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
})
