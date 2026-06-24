# Tech Stack

All choices favor TypeScript, the Expo ecosystem, and free tiers. Pin to the
latest stable Expo SDK at project creation (`npx create-expo-app@latest`); the
versions below are floors, not exact pins.

## Core

- **Expo (SDK 53+)** with a custom **dev client** (we need native modules:
  push, biometrics, SQLite). Managed workflow + EAS for builds.
- **React Native + TypeScript** (Expo's default template).
- **Expo Router** - file-based routing that mirrors the Next.js App Router you
  already know. Tabs + stacks map cleanly to the current sidebar/bottom-nav.

## UI & styling

- **NativeWind v4** - Tailwind CSS for React Native. Lets us port the existing
  Tailwind class vocabulary and the exact color tokens (light `#f5f5f7`, dark
  `#000000`, ink `#1d1d1f`; monochrome). See `docs/features/04-design-system.md`.
- **lucide-react-native** - the same icon set the web app uses
  (`lucide-react`), so iconography matches exactly.
- **react-native-svg** - dependency for icons/charts.
- **expo-blur**, **expo-linear-gradient** - to recreate the glass/mesh look of
  the current dashboard.

## Data & state

- **@tanstack/react-query** - already used on web; same caching mental model.
- **expo-sqlite** - on-device database for the offline cache, mutation queue,
  and metadata. (Alternative considered: **WatermelonDB** - more batteries for
  sync but a different data-access model; we prefer a direct port of the
  existing engine. See `docs/architecture/02-offline-first-sync.md`.)
- **@react-native-community/netinfo** - connectivity detection (replaces
  `navigator.onLine` and the `online`/`offline` window events).
- **react-native** `AppState` - trigger sync on foreground.

## Auth

- **@clerk/clerk-expo** - official Clerk SDK for Expo, with
  **expo-secure-store** as the token cache.
- **expo-web-browser** + **expo-auth-session** - OAuth (Google) flows.
- Clerk configured as a **Supabase Third-Party Auth** provider (already set up
  for web; see the main repo's `docs/SECURITY-RLS-ROLLOUT.md`).

## Supabase

- **@supabase/supabase-js** - the same client library as web. Configured with a
  React Native storage adapter and `accessToken` returning the Clerk token, so
  Postgres RLS scopes rows by `auth.jwt() ->> 'sub'`.

## Charts

- **victory-native** (Skia-based; requires `@shopify/react-native-skia`) is the
  pick. It replaces **Recharts** (web-only) and can reproduce the web's exact
  donut/line/bar dimensions and the monochrome grayscale palette (see
  `docs/features/04-design-system.md`). (`react-native-gifted-charts` is a
  lighter SVG-based alternative if Skia proves heavy, but standardize on one.)
  Pie/allocation, bar/spending, and line/trend charts all have direct equivalents.

## Native capabilities

- **expo-notifications** - push (APNs + FCM) and local notifications.
- **expo-local-authentication** - Face ID / Touch ID / fingerprint.
- **expo-secure-store** - encrypted storage for the PIN and Clerk token.
- **expo-haptics** - tactile feedback.
- **expo-application** / **expo-device** - device metadata for push tokens.

## Build & release

- **EAS Build** (Expo Application Services) - free tier covers low build
  volumes; builds iOS without owning a Mac build farm.
- **EAS Submit** - upload to TestFlight / Play Console.

## Cost summary (free unless noted)

- Free: Expo, EAS free tier, Supabase free tier, Clerk free tier (~10k MAU),
  Vercel Hobby, FCM, all the libraries above.
- Paid (unavoidable for stores): **Apple Developer $99/yr**, **Google Play $25
  one-time**.

## Reused from the current repo

- `src/lib/finance/*` and `src/lib/types.ts` - copied verbatim (zero browser
  APIs; verified).
- `src/lib/offline/*` - ported with a storage/connectivity swap.

See `docs/features/03-reusable-logic.md` for the exact file map.
