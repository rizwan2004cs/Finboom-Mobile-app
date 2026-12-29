// Sticky top bar. Like the website's mobile header: page title, then the active profile (tap to
// switch), a theme toggle, a sync button, the notification bell with its unread badge, and your
// avatar (tap for settings). The per-screen `right` slot sits before them.

import { useState } from "react"
import { View, Text, Pressable, StyleSheet, ActivityIndicator, Image } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useRouter } from "expo-router"
import { Bell, ChevronDown, ChevronLeft, Moon, RefreshCw, Sun } from "lucide-react-native"
import * as Haptics from "expo-haptics"
import { BlurView } from "expo-blur"
import { useTheme, useThemePreference } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useOffline } from "@/providers/offline-provider"
import { useNotifications } from "@/providers/notifications-provider"
import { NotificationsSheet } from "@/components/header/notifications-sheet"
import { ProfileSheet } from "@/components/header/profile-sheet"

export function TopBar({
  title,
  onBack,
  right,
}: {
  title: string
  onBack?: () => void
  right?: React.ReactNode
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { online, status, triggerSync } = useOffline()
  const { unread } = useNotifications()
  const { setPreference } = useThemePreference()
  const [sheet, setSheet] = useState<"profile" | "notifications" | null>(null)

  const syncColor = !online ? t.inkFaint : status === "error" ? t.negative : t.inkMuted
  const dark = t.scheme === "dark"
  const initial = (user?.firstName ?? activeProfile?.name ?? "P").charAt(0).toUpperCase()

  const tap = (fn: () => void) => () => {
    Haptics.selectionAsync().catch(() => {})
    fn()
  }

  return (
    <View style={{ paddingTop: insets.top }}>
      <BlurView intensity={40} tint={t.blurTint} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: t.glassElevated }]} />
      <View style={[styles.row, { borderBottomColor: t.border }]}>
        <View style={styles.left}>
          {onBack && (
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <ChevronLeft size={24} color={t.ink} />
            </Pressable>
          )}
          <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        <View style={styles.right}>
          {right}
          {activeProfile && (
            <Pressable
              onPress={tap(() => setSheet("profile"))}
              style={styles.profilePill}
              accessibilityRole="button"
              accessibilityLabel={`Profile ${activeProfile.name}. Switch profile`}
            >
              <Text style={[styles.profileText, { color: t.ink }]} numberOfLines={1}>{activeProfile.name}</Text>
              <ChevronDown size={14} color={t.inkMuted} />
            </Pressable>
          )}
          <Pressable
            onPress={tap(() => setPreference(dark ? "light" : "dark"))}
            hitSlop={6}
            style={styles.iconBtn}
            accessibilityLabel={dark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {dark ? <Sun size={19} color={t.inkMuted} strokeWidth={1.7} /> : <Moon size={19} color={t.inkMuted} strokeWidth={1.7} />}
          </Pressable>
          <Pressable
            onPress={tap(triggerSync)}
            hitSlop={6}
            style={styles.iconBtn}
            accessibilityLabel={!online ? "Offline. Sync when back online" : "Sync now"}
          >
            {status === "syncing" ? (
              <ActivityIndicator size="small" color={t.inkMuted} />
            ) : (
              <RefreshCw size={19} color={syncColor} strokeWidth={1.7} />
            )}
          </Pressable>
          <Pressable
            onPress={tap(() => setSheet("notifications"))}
            hitSlop={6}
            style={styles.iconBtn}
            accessibilityLabel={unread > 0 ? `${unread} unread notifications` : "Notifications"}
          >
            <Bell size={19} color={t.inkMuted} strokeWidth={1.7} />
            {unread > 0 && (
              <View style={[styles.badge, { backgroundColor: t.negative }]}>
                <Text style={styles.badgeText}>{unread > 9 ? "9+" : unread}</Text>
              </View>
            )}
          </Pressable>
          <Pressable
            onPress={() => router.push("/settings" as never)}
            style={[styles.avatar, { backgroundColor: t.ink }]}
            accessibilityLabel="Settings"
          >
            {user?.imageUrl ? (
              <Image source={{ uri: user.imageUrl }} style={styles.avatarImg} />
            ) : (
              <Text style={[styles.avatarText, { color: t.canvas }]}>{initial}</Text>
            )}
          </Pressable>
        </View>
      </View>
      {sheet === "profile" && <ProfileSheet visible onClose={() => setSheet(null)} />}
      {sheet === "notifications" && <NotificationsSheet visible onClose={() => setSheet(null)} />}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  left: { flexDirection: "row", alignItems: "center", gap: 4, flex: 1, minWidth: 0 },
  backBtn: { marginLeft: -8 },
  title: { fontSize: 18, fontWeight: "700", letterSpacing: -0.4, flexShrink: 1 },
  right: { flexDirection: "row", alignItems: "center", gap: 4 },
  profilePill: { flexDirection: "row", alignItems: "center", gap: 2, maxWidth: 92, paddingHorizontal: 6, height: 32 },
  profileText: { fontSize: 13, fontWeight: "600", flexShrink: 1 },
  iconBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 1,
    right: 0,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginLeft: 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: { width: 30, height: 30 },
  avatarText: { fontSize: 13, fontWeight: "700" },
})
