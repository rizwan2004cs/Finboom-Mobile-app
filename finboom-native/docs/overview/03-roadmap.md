# Roadmap

Phased build plan. Each phase has a Definition of Done (DoD). Effort assumes one
developer familiar with the existing web app.

## Phase 0 - Accounts & prerequisites (0.5 day)

- Apple Developer ($99/yr), Google Play ($25 once).
- Firebase project for FCM (Android push); APNs key uploaded to Firebase/EAS.
- Expo account + EAS CLI.
- Decide bundle id `com.finboom.app`.

DoD: accounts active; `eas` logged in.

## Phase 1 - Project foundation (1-2 days)

- `create-expo-app`, TypeScript, Expo Router, NativeWind, dev client.
- App theming (colors, fonts, dark mode), base layout, tab + stack navigators.
- Copy reusable TS (`finance/*`, `types.ts`).

DoD: app boots on a device with themed empty screens and working navigation.
See `docs/foundation/01-project-setup.md`.

## Phase 2 - Auth (1 day)

- `@clerk/clerk-expo`, secure-store token cache, sign in/up/out.
- Auth-gated routing (redirect to login when signed out).
- Cached-identity fallback when offline (mirror `src/hooks/use-auth.tsx`).

DoD: sign in, persist session across restarts, sign out.
See `docs/foundation/02-auth-clerk.md`.

## Phase 3 - Offline data layer (3-4 days, the core)

- `expo-sqlite` schema for all entity stores + `_queue` + `_meta`.
- Port `db.ts`, `data.ts`, `queue.ts`, `sync.ts` (storage + connectivity swap).
- Supabase client with Clerk token + RN storage adapter.
- NetInfo + AppState driven sync; delta pull; queue replay; poison drop.

DoD: read/write fully offline; reconnect syncs with no duplicates; the
anonymous-probe and account-switch behaviors match web.
See `docs/architecture/02-offline-first-sync.md` and
`docs/foundation/03-data-layer-supabase.md`.

## Phase 4 - Core screens (5-8 days)

Build in this order (each backed by the offline data layer + TanStack Query):

1. Dashboard (net worth, allocation, spending, trend).
2. Assets, Liabilities, Transactions (CRUD + modals).
3. Budgets, Parties, Goals, SIPs.
4. Snapshots, Health (Wealth Check), Profiles, Settings.
5. Calculators.

DoD: every screen in `docs/features/02-screens-spec.md` works against real data.

## Phase 5 - Native features (2-3 days)

- Push notifications end-to-end (`docs/native/01-push-notifications.md`).
- Biometric / PIN lock (`docs/native/02-biometric-lock.md`).
- Haptics, status bar, splash polish (`docs/native/03-haptics-misc.md`).

DoD: closed-app push works on both platforms; app lock works.

## Phase 6 - Backend deltas (0.5-1 day)

- Device-token table + `/api/push/register-device` route.
- Push send path for native tokens in the notifications generator.

DoD: cron-triggered notification reaches a native device.
See `docs/backend/01-main-repo-changes.md`.

## Phase 7 - Assets & store prep (1 day)

- App icon (1024) + splash; generated sets.
- Screenshots, descriptions, privacy labels / data safety, privacy + terms URLs.

DoD: store metadata complete. See `docs/release/`.

## Phase 8 - Beta & launch (1 week wall-clock)

- EAS Build + Submit; TestFlight + Play internal testing; fix feedback.
- Submit to production; respond to review.

DoD: live on both stores.

## Rough total

~3-4 focused weeks for a polished v1, dominated by Phase 4 (screens) and
Phase 3 (offline engine).
