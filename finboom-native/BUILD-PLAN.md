# FinBoom Native - Build Plan (Spec-Driven)

Living checklist for porting the FinBoom web app (`../finboom`) to a native
React Native + Expo app with full feature parity. Source of truth for behavior
and UI is the web repo. The app lives in `finboom-app/`.

Legend: `[ ]` todo · `[~]` in progress · `[x]` done. Each phase ends with a
verify gate (typecheck must pass; later phases add device checks).

## Phase 0 - Scaffold & tooling  ✅
- [x] `create-expo-app` (TypeScript, Expo Router) at `finboom-app/`
- [x] Install deps (styling, gestures, fonts, auth, data/offline, charts, native)
- [x] NativeWind v4 wired (babel/metro/global.css) + tailwind tokens
- [x] `app.json` (scheme, bundle ids, plugins)
- [x] tsconfig path alias `@/*` -> `src/*`
- [x] `.env.example` (Clerk, Supabase, API base)
- Gate: `tsc --noEmit` passes.

## Phase 1 - Design system (literal UI)  ✅
- [x] Theme provider (light/dark/system) + `useTheme`
- [x] `MeshBackground` app-root background
- [x] `GlassCard` (BlurView + tint + specular) standard + elevated
- [x] `GlassButton` (default / primary / destructive) with press scale
- [x] Field primitives (`TextField`, `Segmented`, `ChipGrid`, `Toggle`, `CheckRow`), `Toast`, `FormSheet`, `Fab`
- [ ] Custom fonts (Inter/Serif/Mono) loaded — deferred (system fonts in use)

## Phase 2 - Reused logic (copy verbatim)  ✅
- [x] `src/lib/types.ts`, `src/lib/constants.ts`, `src/lib/utils.ts`
- [x] `src/lib/finance/{portfolio,goals,wealth-check,calculators,format}.ts`
- [x] `src/lib/tools.ts` (calculator registry)
- [ ] Port finance unit tests (jest-expo) — deferred

## Phase 3 - Offline data layer (the core)  ✅
- [x] `src/lib/offline/db.ts` (expo-sqlite impl of db.ts surface)
- [x] `src/lib/offline/queue.ts` (verbatim)
- [x] `src/lib/offline/data.ts` (NetInfo, expo-crypto, event emitter swaps)
- [x] `src/lib/offline/sync.ts` (NetInfo + AppState)
- [x] `src/lib/offline/index.ts` barrel
- [x] `src/supabase/client.ts` (RN, Clerk accessToken)
- [x] `OfflineProvider` + sync->Query invalidation bridge

## Phase 4 - Auth (Clerk)  ✅
- [x] ClerkProvider + SecureStore token cache
- [x] `login.tsx` (email + Google SSO + verify code)
- [x] `useAuth`/`useUser` wrapper with offline cached identity
- [x] Auth gate in root `_layout.tsx`

## Phase 5 - Providers & navigation shell  ✅
- [x] Provider order: Clerk > Query > Theme > Toast > Offline > Profile > Currency
- [x] `useProfile` + ProfileProvider
- [x] `useCurrency` (rates cached to AsyncStorage) + CurrencyProvider
- [x] Tabs layout + custom glass nav
- [x] More sheet (slide-up)
- [x] Shared `TopBar`

## Phase 6 - Core screens (full CRUD, match web)  ✅
- [x] Dashboard, Assets, Liabilities, Transactions, Budget, Parties, Goals,
      SIPs, Snapshots, Health/Wealth Check, Settings
- [x] Calculators (SIP, Step-Up SIP, lumpsum, FD, HRA, income tax, XIRR)

## Phase 7 - Charts  ✅
- [x] AllocationChart (donut), NetWorthChart (line), SpendingChart (bar)
- [x] Analytics screen (net worth, allocation, spending, income vs expense)

## Phase 8 - Data import  ✅
- [x] Import flow (expo-document-picker + xlsx/CSV parse) mirroring web import-modal
- [x] Column mapping + validation + bulk insert via data layer
- [x] Snapshots capture/update/delete

## Phase 9 - Native features  ✅
- [x] Push registration (expo-notifications, device token -> backend)
- [x] PIN + biometric (Face ID / fingerprint) lock gate + Settings setup
- [x] Haptics on key actions; sync status indicator

## Phase 10 - Backend deltas (web repo `../finboom`)  ✅
- [x] `device_tokens` migration + RLS
- [x] `/api/push/device` (POST/DELETE) via admin client + Clerk bearer
- [x] Expo push send path in notifications generator
- [x] `/api/account/delete` (all tables + shared_access + Clerk user)

## Phase 11 - Release prep  🚧
- [x] `eas.json` profiles (development / preview / production + submit)
- [x] Bundle ids, version/build numbers, Face ID usage strings in `app.json`
- [x] Default icon/splash assets present (from scaffold)
- [ ] Branded icon/splash artwork
- [ ] Store metadata, privacy/terms, data-safety labels
- [ ] EAS project id (`eas init`) + first production build

## Deferred - Secure RLS rollout (DO LATER)  ⏳
The live Supabase project currently runs with **open RLS** (anon key can read
rows) and the web app does NOT send Clerk tokens to Supabase
(`NEXT_PUBLIC_SUPABASE_CLERK_AUTH` is unset). Mobile mirrors this today via
`EXPO_PUBLIC_SUPABASE_CLERK_AUTH=false` (anon key + explicit `.eq("user_id", …)`
filtering), so the same Clerk user already sees the same data on web and mobile.

To lock it down later (do all three together, then verify):
- [ ] Enable Clerk as a Supabase **Third-Party Auth** provider (Supabase dashboard
      → Authentication → Third-Party Auth → Clerk; add the Clerk domain). Enable
      the Supabase integration in the Clerk dashboard so session tokens carry the
      `role: authenticated` claim.
- [ ] Apply the secure-RLS migration (`finboom/supabase/migrations/*secure_rls*`).
- [ ] Flip `NEXT_PUBLIC_SUPABASE_CLERK_AUTH=true` (web) **and**
      `EXPO_PUBLIC_SUPABASE_CLERK_AUTH=true` (`finboom-app/.env.local`).
- [ ] Verify: anon read returns `[]`/401, authed web + mobile still read/write.

## Verify loop (run every phase)
1. `node_modules/.bin/tsc --noEmit`
2. `npx expo lint`
3. Manual smoke on simulator for UI/native phases
