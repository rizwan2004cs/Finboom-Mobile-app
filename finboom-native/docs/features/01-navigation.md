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

```tsx
// app/(app)/(tabs)/_layout.tsx
import { Tabs } from "expo-router";
import { LayoutDashboard, Wallet, ArrowUpDown, CreditCard, MoreHorizontal } from "lucide-react-native";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: "#1d1d1f" }}>
      <Tabs.Screen name="dashboard" options={{ title: "Home", tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={22} /> }} />
      <Tabs.Screen name="assets" options={{ title: "Assets", tabBarIcon: ({ color }) => <Wallet color={color} size={22} /> }} />
      <Tabs.Screen name="transactions" options={{ title: "Track", tabBarIcon: ({ color }) => <ArrowUpDown color={color} size={22} /> }} />
      <Tabs.Screen name="liabilities" options={{ title: "Loans", tabBarIcon: ({ color }) => <CreditCard color={color} size={22} /> }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: ({ color }) => <MoreHorizontal color={color} size={22} /> }} />
    </Tabs>
  );
}
```

## More screen (grid)

From the web `moreSheetItems` - a grid of links on the `more` tab (or a
bottom-sheet using `@gorhom/bottom-sheet` to match the web slide-up feel):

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

Recreate `src/components/top-bar.tsx`: a header with the app name/logo, the
active profile switcher (from `useProfile`), and the notification bell. Use a
shared header component rendered inside each stack screen (since
`headerShown: false` on tabs).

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
