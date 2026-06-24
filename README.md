# FinBoom Native - Build Documentation

Build-ready specs for **FinBoom as a true native mobile app** (Android + iOS)
using **React Native + Expo**, with **full offline-first parity** from v1. This
is not a PWA wrapper - the UI is rebuilt natively while the existing backend
(Supabase + Clerk + Vercel API/cron) is reused unchanged.

Copy this folder into a separate repo and start with the overview docs.

## Tech stack (one-liner)

Expo + React Native (TypeScript), Expo Router, NativeWind, TanStack Query,
expo-sqlite (offline), @clerk/clerk-expo, @supabase/supabase-js,
expo-notifications, expo-local-authentication. See
`docs/overview/02-tech-stack.md`.

## How to use these docs

Read in order; each doc ends with a Definition of Done.

1. Overview - what we're building and why.
2. Architecture - how it fits together (read before coding).
3. Foundation - set up the project, auth, and the data layer.
4. Features - navigation, screens, and what code to reuse.
5. Native - push, biometric lock, haptics.
6. Release - icons, store submission, privacy.
7. Backend - the small additive changes in the web repo.

## Folder map

- `docs/overview/`
  - `01-vision-scope.md` - goals, in/out of scope, success criteria
  - `02-tech-stack.md` - dependencies + rationale + free-tier notes
  - `03-roadmap.md` - phased plan with Definition of Done per phase
- `docs/architecture/`
  - `01-system-architecture.md` - layers and data flow (with diagram)
  - `02-offline-first-sync.md` - SQLite + ported sync engine (the core)
  - `03-data-model.md` - all tables, columns, and RLS
- `docs/foundation/`
  - `01-project-setup.md` - Expo init, NativeWind, routing structure
  - `02-auth-clerk.md` - Clerk Expo + offline cached identity
  - `03-data-layer-supabase.md` - Supabase client, offline modules, providers
- `docs/features/`
  - `01-navigation.md` - Expo Router tabs + More + deep links
  - `02-screens-spec.md` - every screen with data sources and web refs
  - `03-reusable-logic.md` - exact files to copy vs port vs rewrite
  - `04-design-system.md` - literal UI parity: Liquid Glass tokens, materials,
    typography, components, charts (read before building any screen)
- `docs/native/`
  - `01-push-notifications.md` - expo-notifications end-to-end
  - `02-biometric-lock.md` - Face ID / Touch ID / PIN lock
  - `03-haptics-misc.md` - haptics, status bar, splash, safe areas
- `docs/release/`
  - `01-icons-splash.md` - app icon + splash via Expo
  - `02-store-submission.md` - EAS build/submit, TestFlight, Play
  - `03-privacy-terms.md` - privacy policy, data labels, account deletion
- `docs/backend/`
  - `01-main-repo-changes.md` - device tokens, push send, RLS confirmation

## What is reused from the web app

- Copied verbatim: `src/lib/finance/*`, `src/lib/types.ts` (no browser APIs).
- Ported with a storage/connectivity swap: `src/lib/offline/*` (plus a few
  browser-global swaps - see `docs/architecture/02-offline-first-sync.md`).
- Rebuilt natively but **visually identical**: all UI/screens and charts are
  reimplemented in React Native to reproduce the web's "Liquid Glass" look
  pixel-for-pixel (React DOM can't run on native, but the design is matched
  exactly - see `docs/features/04-design-system.md`).
- Backend: reused as-is; only `device_tokens` + a push route are added.

See `docs/features/03-reusable-logic.md` for the full map.

## Cost

Free: Expo/EAS, Supabase, Clerk, Vercel, FCM, all libraries. Paid (stores only):
Apple Developer $99/yr, Google Play $25 once.

## Prerequisites snapshot

Node 20+, Xcode, Android Studio, an Expo account, and (for stores) Apple +
Google developer accounts. Full details in `docs/foundation/01-project-setup.md`
and `docs/release/02-store-submission.md`.
