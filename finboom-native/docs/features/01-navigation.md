# Navigation

Maps the web navigation (`src/components/navigation.tsx`) to Expo Router. On
mobile the web app already uses a bottom tab bar plus a "More" sheet; we mirror
that exactly.

## Bottom tabs (primary)

From the web `mobileNavItems`:

- Home -> `/(app)/(tabs)/dashboard` (icon: LayoutDashboard)
- Assets -> `/(app)/(tabs)/assets` (Wallet)
- Track -> `/(app)/(tabs)/transactions` (ArrowUpDown)
- Loans -> `/(app)/(tabs)/liabilities` (CreditCard)
- More -> opens the More screen/sheet (MoreHorizontal)

Exact styling to match the web `MobileBottomNav` (`src/components/navigation.tsx`):
the bar is a `glass-elevated` surface (use the elevated `GlassCard` /
`BlurView`); icons are `20px` (`w-5 h-5`) `strokeWidth={1.5}`, label `10px`/500;
the **active** item is ink (`#1d1d1f` light / `#f5f5f7` dark) with the icon
scaled `1.10`, the **inactive** item is muted (`#86868b`). Tints must be
theme-aware (the previous hardcoded `#1d1d1f` is invisible on the dark `#000`
canvas).

```tsx
// app/(app)/(tabs)/_layout.tsx
import { Tabs } from "expo-router";
import { useColorScheme } from "react-native";
import { LayoutDashboard, Wallet, ArrowUpDown, CreditCard, MoreHorizontal } from "lucide-react-native";

export default function TabsLayout() {
  const dark = useColorScheme() === "dark";
  const active = dark ? "#f5f5f7" : "#1d1d1f";
  const inactive = "#86868b";
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: active,
        tabBarInactiveTintColor: inactive,
        tabBarStyle: { position: "absolute", borderTopWidth: 0, backgroundColor: "transparent" },
        tabBarBackground: () => <GlassElevatedBackground />, // BlurView, see design-system doc
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Home", tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={20} strokeWidth={1.5} /> }} />
      <Tabs.Screen name="assets" options={{ title: "Assets", tabBarIcon: ({ color }) => <Wallet color={color} size={20} strokeWidth={1.5} /> }} />
      <Tabs.Screen name="transactions" options={{ title: "Track", tabBarIcon: ({ color }) => <ArrowUpDown color={color} size={20} strokeWidth={1.5} /> }} />
      <Tabs.Screen name="liabilities" options={{ title: "Loans", tabBarIcon: ({ color }) => <CreditCard color={color} size={20} strokeWidth={1.5} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color }) => <MoreHorizontal color={color} size={20} strokeWidth={1.5} /> }} />
    </Tabs>
  );
}
```

See `docs/features/04-design-system.md` for `GlassElevatedBackground` and tokens.

## More screen (grid)

From the web `moreSheetItems`. Match the web `MobileBottomNav` slide-up sheet:
`@gorhom/bottom-sheet` with a `rounded-t-2xl` top, a `36x4` drag handle, a "More"
title row (`15`/600) with a close button, then a **3-column grid** of tiles.
Each tile: `22px` icon (`strokeWidth 1.5`) + `11`/500 label, `active:scale-95`
press; the active route's tile is filled ink (`#1d1d1f` / white in dark) with
inverse icon/label, others sit on a white/`#2c2c2e` card. Items in order:

- Budget (`/budget`, PiggyBank)
- Parties (`/parties`, HandCoins)
- Goals (`/goals`, Target)
- SIPs (`/sips`, Repeat)
- Snapshots (`/snapshots`, Camera)
- Health (`/health`, Heart)
- Calculators (`/calculators`, Calculator)
- Profiles (`/profiles`, Users)
- Settings (`/settings`, Settings)
- (Blog deferred - see `docs/overview/01-vision-scope.md`)

## Top bar

Recreate `src/components/top-bar.tsx` exactly: a sticky `glass-elevated` header,
height `56` (`h-14`), hairline bottom border. On mobile the left side shows a
two-line greeting - `Hi, {firstName}` (`17`/600, ink, tracking -0.3) over
`FinBoom` (`11`, muted). The right side holds, in order: the profile switcher
(only when `profiles.length > 1`; a pill button showing the active profile name +
`ChevronDown`, opening a menu with a `#34c759` dot on the active one), the
**SyncButton** (offline/sync indicator), the **NotificationBell**, and the avatar
(user image, or an ink circle with the first initial) whose menu has email +
"Log out" in destructive red.

Render this as a shared header component. Tabs use `headerShown: false`, so place
the header inside each screen (or via a shared layout wrapper) so it appears
everywhere with the profile switcher and bell. Match tokens/spacing from
`docs/features/04-design-system.md`.

## Stack screens

The non-tab routes above live in `app/(app)/` as stack screens (push/pop with
native transitions). Detail/edit flows (e.g. asset detail) can be additional
stack routes or modal presentations:

```tsx
// present a screen as a modal
<Stack.Screen name="assets/new" options={{ presentation: "modal" }} />
```

## Deep links

- `scheme: "finboom"` (set in `app.config.ts`).
- Notification taps route to a path via the `data.url` payload (see
  `docs/native/01-push-notifications.md`).
- Expo Router resolves both `finboom://dashboard` and universal links if
  configured.

## Reorderable nav (optional, later)

The web sidebar supports drag-to-reorder persisted in `localStorage`. This is
low priority on mobile; if wanted, persist order in AsyncStorage and reorder the
More grid.

## DoD

All tabs and More items navigate; back gestures work; the top bar shows the
profile switcher and notification bell on every screen.
