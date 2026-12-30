// The shared top bar: greeting, profile switcher, notifications, avatar (opens Settings). Deliberately
// quieter than the website's: theme lives in Settings, and sync only appears while it has something to say
// (syncing, offline, or failed). Pull down on any list to sync by hand.

import { useState } from "react"
import { ActivityIndicator, Image, StyleSheet, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { Bell, ChevronDown, CloudOff, RefreshCw } from "lucide-react-native"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOffline } from "@/providers/offline-provider"
import { useNotifications } from "@/providers/notifications-provider"
import { NotificationsSheet } from "@/components/header/notifications-sheet"
import { ProfileSheet } from "@/components/header/profile-sheet"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"

export function TopBar() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { online, status, triggerSync } = useOffline()
  const { unread } = useNotifications()
  const [sheet, setSheet] = useState<"profile" | "notifications" | null>(null)
  const name = user?.firstName ?? "there"

  return (
    <View style={{ paddingTop: insets.top, backgroundColor: t.surface }}>
      <View style={[styles.row, { borderBottomColor: t.border }]}>
        <View style={styles.left}>
          <Text style={[styles.greeting, { color: t.ink }]} numberOfLines={1}>Hi, {name}</Text>
          {activeProfile && (
            <Pressable
              onPress={() => setSheet("profile")}
              hitSlop={{ top: 6, bottom: 12, left: 8, right: 16 }}
              style={styles.profile}
              accessibilityRole="button"
              accessibilityLabel={`Profile ${activeProfile.name}. Switch profile`}
            >
              <Text style={[styles.profileText, { color: t.inkFaint }]} numberOfLines={1}>{activeProfile.name}</Text>
              <ChevronDown size={13} color={t.inkFaint} />
            </Pressable>
          )}
        </View>
        {status === "syncing" ? (
          <View style={styles.icon}><ActivityIndicator size="small" color={t.inkFaint} /></View>
        ) : !online ? (
          <View style={styles.icon} accessibilityLabel="Offline"><CloudOff size={19} color={t.inkFaint} strokeWidth={1.7} /></View>
        ) : status === "error" ? (
          <Pressable onPress={triggerSync} style={styles.icon} accessibilityRole="button" accessibilityLabel="Sync failed. Try again">
            <RefreshCw size={19} color={t.negative} strokeWidth={1.7} />
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => setSheet("notifications")}
          style={styles.icon}
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `${unread} unread notifications` : "Notifications"}
        >
          <Bell size={20} color={t.inkMuted} strokeWidth={1.6} />
          {unread > 0 && <View style={[styles.dot, { backgroundColor: t.negative, borderColor: t.surface }]} />}
        </Pressable>
        <Pressable
          onPress={() => router.navigate("/settings" as never)}
          style={[styles.avatar, { backgroundColor: t.ink }]}
          accessibilityRole="button"
          accessibilityLabel="Settings"
        >
          {user?.imageUrl
            ? <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
            : <Text style={[styles.avatarText, { color: t.canvas }]}>{name.charAt(0).toUpperCase()}</Text>}
        </Pressable>
      </View>
      {sheet === "profile" && <ProfileSheet visible onClose={() => setSheet(null)} />}
      {sheet === "notifications" && <NotificationsSheet visible onClose={() => setSheet(null)} />}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { height: 58, flexDirection: "row", alignItems: "center", paddingHorizontal: 16, gap: 4, borderBottomWidth: 1 },
  left: { flex: 1, minWidth: 0 },
  greeting: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2 },
  profile: { flexDirection: "row", alignItems: "center", gap: 3, alignSelf: "flex-start" },
  profileText: { fontSize: 12, flexShrink: 1 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 11, right: 12, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: 34, height: 34 },
  avatarText: { fontSize: 14, fontWeight: "600" },
})
