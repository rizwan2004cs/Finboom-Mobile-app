# Push Notifications

Replaces the web Web-Push/VAPID flow (`src/hooks/use-push.ts`, `public/sw.js`)
with `expo-notifications`. Primary path: the **Expo Push Service** (free, relays
to APNs + FCM). FCM/APNs direct is an alternative.

## Credentials (one-time)

- iOS: an APNs key (.p8) uploaded to EAS (`eas credentials`).
- Android: an FCM project; upload the FCM server credentials to EAS. Even with
  the Expo Push Service, Android delivery goes through FCM.
- Set `extra.eas.projectId` in `app.config.ts` (needed for the push token).

## Client registration

```ts
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";

export async function registerForPush(): Promise<void> {
  if (!Device.isDevice) return; // no push on simulators

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;
  if (existing !== "granted") {
    status = (await Notifications.requestPermissionsAsync()).status;
  }
  if (status !== "granted") return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Default",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const projectId = /* Constants.expoConfig?.extra?.eas?.projectId */ "";
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

  await fetch(`${API_BASE}/api/push/register-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getClerkToken()}` },
    body: JSON.stringify({ token, platform: Platform.OS }),
  });
}
```

Call `registerForPush()` after sign-in (in the offline/auth provider), mirroring
where the web app calls `usePushSubscription`.

## Foreground handling + taps (deep links)

```ts
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true,
    shouldPlaySound: true, shouldSetBadge: true,
  }),
});

// route on tap
Notifications.addNotificationResponseReceivedListener((response) => {
  const url = response.notification.request.content.data?.url ?? "/dashboard";
  router.push(String(url));
});
```

The `data.url` matches the web notification payloads produced in
`src/lib/notifications/generate.ts` (per-type deep links).

## Backend changes (summary)

Detailed in `docs/backend/01-main-repo-changes.md`:

- New `device_tokens` table: `user_id`, `token` (unique), `platform`.
- New `/api/push/register-device` route (auth via Clerk; upsert on `token`).
- Notification sender posts to the Expo Push API
  (`https://exp.host/--/api/v2/push/send`) for stored tokens, alongside the
  existing web-push for browser users.

## Local notifications (optional nicety)

SIP reminders and budget alerts can also fire as **local** notifications
scheduled on-device (e.g. `Notifications.scheduleNotificationAsync` for the SIP
day), so reminders work even without the server. Keep the server push as the
source of truth; local is a bonus.

## DoD

A notification created by the cron (`/api/cron/notifications`) arrives on a
fully-closed app on both platforms and, when tapped, opens the correct screen.
