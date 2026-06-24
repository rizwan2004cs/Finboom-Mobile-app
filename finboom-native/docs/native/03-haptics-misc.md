# Haptics, Status Bar, Splash & Misc

Small native touches that make the app feel first-class.

## Haptics (expo-haptics)

```ts
import * as Haptics from "expo-haptics";

Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);   // button taps
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); // saved
Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);   // failed
```

Use on: add/edit/delete confirmations, milestone celebrations (net worth crossing
a threshold - mirrors the web milestone idea), pull-to-refresh, and destructive
confirmations.

## Status bar (expo-status-bar)

- Use `<StatusBar style="auto" />` so it adapts to light/dark.
- Match the themed background (`#f5f5f7` light, `#000000` dark - see
  `docs/features/04-design-system.md`).

## Splash screen (expo-splash-screen)

```ts
import * as SplashScreen from "expo-splash-screen";
SplashScreen.preventAutoHideAsync();
// after fonts + first sync are ready:
await SplashScreen.hideAsync();
```

Configure the splash image/background in `app.config.ts` (see
`docs/release/01-icons-splash.md`).

## Safe areas

- Wrap screens with `SafeAreaView` / `useSafeAreaInsets` from
  `react-native-safe-area-context` so content clears the notch and the home
  indicator (the web app already accounts for `env(safe-area-inset-bottom)` in
  the bottom nav).

## Orientation

- Lock to portrait to match the web manifest (`orientation: portrait-primary`):
  set `orientation: "portrait"` in `app.config.ts`.

## Pull to refresh

- Add `RefreshControl` to list screens to trigger `triggerSync()` from the
  offline provider, giving users a manual sync gesture.

## Network/sync indicator

- Port `src/components/offline-indicator.tsx` to a small banner/toast driven by
  the sync status (`syncing | synced | error | offline | online`) and pending
  mutation count.

## DoD

Haptics fire on key actions, status bar + splash match the theme, content
respects safe areas, and the app stays portrait.
