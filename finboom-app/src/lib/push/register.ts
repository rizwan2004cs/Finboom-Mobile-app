// Expo push registration. Replaces the web's Web-Push/VAPID subscription
// (use-push.ts) with native push: request permission, create the Android
// channel, and return the Expo push token. The token is later persisted to the
// backend device_tokens table (see usePushRegistration).

import { Platform } from "react-native"
import * as Notifications from "expo-notifications"
import * as Device from "expo-device"
import Constants from "expo-constants"

// Show banners + play sound for notifications received while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

function getProjectId(): string | undefined {
  const fromExpoConfig = Constants.expoConfig?.extra?.eas?.projectId as string | undefined
  const fromEasConfig = (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId
  return fromExpoConfig ?? fromEasConfig
}

export async function registerForPushToken(): Promise<string | null> {
  // Push tokens are only issued on physical devices.
  if (!Device.isDevice) return null

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }

  const { status: existing } = await Notifications.getPermissionsAsync()
  let status = existing
  if (existing !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status
  }
  if (status !== "granted") return null

  try {
    const projectId = getProjectId()
    const res = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)
    return res.data
  } catch {
    // EAS projectId not configured yet (dev) — degrade gracefully.
    return null
  }
}
