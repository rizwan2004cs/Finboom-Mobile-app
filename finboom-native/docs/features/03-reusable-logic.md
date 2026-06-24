# Reusable Logic Map

What to copy from the existing web repo, what to port with small changes, and
what to leave behind.

## Copy verbatim (zero browser dependencies - verified)

A grep of `src/lib/finance/*` for `window`/`document`/`navigator`/
`localStorage`/`process.env` returned no matches, so these move as-is:

- `src/lib/finance/portfolio.ts` (+ `portfolio.test.ts`)
- `src/lib/finance/wealth-check.ts` (+ `wealth-check.test.ts`)
- `src/lib/finance/calculators.ts` (+ `calculators.test.ts`)
- `src/lib/finance/format.ts` (+ `format.test.ts`)
- `src/lib/finance/goals.ts`
- `src/lib/types.ts` (shared row/types)
- `src/lib/tools.ts` (calculator registry; verify no web-only imports)
- `src/lib/constants.ts` (asset classes, categories; verify no web-only imports)

Tests can run under Jest (jest-expo) or Vitest; the math is environment-agnostic.

> Hermes / Intl caveat (verify early): `format.ts` is user-facing money. If it
> uses `Intl.NumberFormat` / `toLocaleString` for currency, validate output on
> **both** iOS and Android - Hermes (Expo's default engine) has historically
> shipped a limited `Intl` with locale differences across platforms. If results
> diverge from web, either enable the Intl-enabled Hermes variant or add a
> polyfill (`@formatjs/intl-numberformat` + locale data). This is "copied
> verbatim" code, so confirm parity before relying on it.

## Port with small swaps

The offline engine - swap storage + connectivity only (see
`docs/architecture/02-offline-first-sync.md`):

- `src/lib/offline/db.ts` -> `sqlite.ts` (expo-sqlite; same function surface).
  This is effectively a rewrite against expo-sqlite's async API, not a small swap
  (the web uses raw IndexedDB with `onupgradeneeded` versioned migrations).
- `src/lib/offline/queue.ts` -> copied almost verbatim
- `src/lib/offline/data.ts` -> copied, but swap THREE browser globals (verified
  in the web source): `navigator.onLine` -> NetInfo (async `isOnline`),
  `crypto.randomUUID()` -> `expo-crypto` + `react-native-get-random-values`, and
  `window.dispatchEvent(CustomEvent)` -> an RN event emitter. See
  `docs/architecture/02-offline-first-sync.md`.
- `src/lib/offline/sync.ts` -> copied; NetInfo + AppState instead of window
  `online`/`offline` events and `navigator.onLine` in the retry scheduler.
- `src/lib/offline/index.ts` -> re-export barrel

Hooks (port, adjust imports for RN):

- `src/hooks/use-profile.tsx` -> RN context (AsyncStorage for active profile id)
- `src/hooks/use-currency.tsx` -> RN context; swap `localStorage` for AsyncStorage
  (selected currency) and cache the `exchange_rates` map to AsyncStorage so
  conversions work offline (see `docs/architecture/03-data-model.md`). Note it
  uses `new Intl.NumberFormat(... style:"currency")` - subject to the Hermes Intl
  caveat below.
- `src/hooks/use-auth.tsx` -> wrap `@clerk/clerk-expo` + offline cached identity
- `src/hooks/use-offline-query.ts`, `use-offline-mutation.ts` -> TanStack wiring

Utility:

- `src/lib/utils.ts` (`cn` via `clsx` + `tailwind-merge`) works with NativeWind;
  keep it.

## Rewrite for native (web APIs not portable)

- `src/hooks/use-push.ts` -> `expo-notifications` flow
  (`docs/native/01-push-notifications.md`).
- `src/components/pin-lock.tsx` -> RN screen + `expo-local-authentication`
  (`docs/native/02-biometric-lock.md`).
- All UI components and pages -> rebuilt with React Native + NativeWind
  (`docs/features/02-screens-spec.md`).
- Charts -> `victory-native` (Recharts is web-only).

## Do NOT copy

- Anything importing `next/*`, `@clerk/nextjs`, `react-dom`, or DOM globals.
- `public/sw.js` (service worker) - native handles background differently.
- Server-only code: `src/app/api/*`, cron routes, `src/lib/blog/*`,
  `src/lib/email/*`, `src/utils/supabase/{server,admin,middleware}.ts`. These
  stay in the web repo; the app calls the deployed endpoints when needed.

## Suggested app source layout

```
src/
  finance/        # copied verbatim
  types.ts
  constants.ts
  offline/        # ported engine (sqlite, queue, data, sync)
  supabase/       # client.ts (RN), getClerkToken
  hooks/          # profile, currency, auth, offline-query/mutation, push
  components/     # native UI
  native/         # notifications, biometric, haptics helpers
```

## DoD

Finance modules imported and passing their existing tests; offline engine
ported and exercising the test checklist in
`docs/architecture/02-offline-first-sync.md`.
