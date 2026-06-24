# Project Setup

## Prerequisites

- Node 20+, Git, Watchman (macOS).
- Xcode + iOS Simulator; Android Studio + an emulator/device.
- Expo account and CLI: `npm i -g eas-cli`.

## Create the app

```bash
npx create-expo-app@latest finboom-app
cd finboom-app
```

Use the default template (TypeScript + Expo Router). This gives an `app/`
directory with file-based routing.

## Install dependencies

```bash
# styling + gestures (reanimated & gesture-handler are required by charts,
# bottom-sheet, and NativeWind animations)
npx expo install nativewind tailwindcss react-native-reanimated \
  react-native-gesture-handler react-native-safe-area-context
# fonts (Inter, per theming below)
npx expo install expo-font @expo-google-fonts/inter
# auth
npx expo install @clerk/clerk-expo expo-secure-store expo-web-browser expo-auth-session
# data + offline (react-native-url-polyfill is required by supabase-js on RN)
npx expo install @supabase/supabase-js react-native-url-polyfill \
  @react-native-async-storage/async-storage expo-sqlite \
  @react-native-community/netinfo @tanstack/react-query
# ui
npx expo install lucide-react-native react-native-svg expo-blur expo-linear-gradient
# charts: pick ONE (see docs/overview/02-tech-stack.md). victory-native (Skia):
npx expo install victory-native @shopify/react-native-skia
#   ...or react-native-gifted-charts (uses svg + linear-gradient, already above):
# npx expo install react-native-gifted-charts
# optional: bottom-sheet for the "More" slide-up (needs gesture-handler + reanimated)
npx expo install @gorhom/bottom-sheet
# native features
npx expo install expo-notifications expo-device expo-local-authentication \
  expo-haptics expo-splash-screen
```

> New Architecture: Expo SDK 53 enables the New Architecture by default. Verify
> your chosen chart library and `@gorhom/bottom-sheet` versions are New-Arch
> compatible (they are in recent releases); pin versions once the build is green.
> Remember to add `react-native-gesture-handler` at the top of the entry file and
> keep the `react-native-reanimated/plugin` LAST in `babel.config.js`.

## NativeWind (Tailwind for RN)

- `tailwind.config.js`: set `content` to `["./app/**/*.{tsx,ts}", "./src/**/*.{tsx,ts}"]`
  and port the EXACT color tokens from the web `globals.css` (light background
  `#f5f5f7`, dark `#000000`, ink `#1d1d1f`; the palette is monochrome, not green).
  The full token table, glass material values, and the native Liquid Glass
  recreation strategy are in `docs/features/04-design-system.md` - follow that
  doc for all theming.
- Add the NativeWind Babel preset and Metro config per NativeWind v4 docs.
- Create `global.css` with the `@tailwind` directives and import it in the root
  layout.

## Expo Router structure

```
app/
  _layout.tsx              # providers: Clerk > Query > Offline > Profile > Currency > Theme
  index.tsx               # redirect: signed-in -> /(app)/dashboard, else -> /(auth)/login
  (auth)/
    _layout.tsx
    login.tsx
    sign-up.tsx
  (app)/
    _layout.tsx           # auth gate (redirect to login when signed out)
    (tabs)/
      _layout.tsx         # bottom tabs: Home, Assets, Track, Loans, More
      dashboard.tsx
      assets.tsx
      transactions.tsx
      liabilities.tsx
      more.tsx
    budget.tsx
    parties.tsx
    goals.tsx
    sips.tsx
    snapshots.tsx
    health.tsx
    profiles.tsx
    settings.tsx
    calculators/
      index.tsx
      [slug].tsx
```

See `docs/features/01-navigation.md` for the navigation mapping and
`docs/features/02-screens-spec.md` for each screen.

## Theming

- Port color tokens and the gradient/glass background look (use
  `expo-linear-gradient` + `expo-blur`).
- Fonts: Inter (sans) via `@expo-google-fonts/inter` and `expo-font`; map the
  serif/mono/display fonts the web uses if needed.
- Dark mode: `useColorScheme()` + NativeWind `dark:` variants; persist the
  user's theme choice in `expo-secure-store`/AsyncStorage to match Settings.

## app.config.ts

There is a single canonical `app.config.ts` in
`docs/release/01-icons-splash.md` ("Canonical app.config.ts") - use that as the
one source of truth. At minimum it must define: `name`, `slug`,
`scheme: "finboom"` (deep links), `ios.bundleIdentifier` and `android.package` =
`com.finboom.app`, `version`, `icon`, `splash`, `orientation: "portrait"`,
`userInterfaceStyle: "automatic"`, `extra.eas.projectId` (required for push
tokens), and the config plugins (`expo-notifications`, `expo-secure-store`,
`expo-local-authentication`, `expo-splash-screen`). Declare iOS
`UIBackgroundModes: ["remote-notification"]` and the `NSFaceIDUsageDescription`
string (required for Face ID).

## Run on a device (dev client, not Expo Go)

Because the app uses native modules (SQLite, notifications, biometrics), build a
dev client:

```bash
npx expo run:ios       # or run:android
# or, for a device build via EAS:
eas build --profile development --platform ios
```

## EAS

```bash
eas build:configure
```

Set up `eas.json` with `development`, `preview`, and `production` profiles. See
`docs/release/02-store-submission.md`.

## DoD

App boots on a real device with themed empty screens, working tab + stack
navigation, and dark mode toggling.
