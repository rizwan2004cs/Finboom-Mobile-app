# Screens Specification

Every screen to build, its data sources, the finance logic it uses, and the web
file to reference for parity. Build in the order listed (matches
`docs/overview/03-roadmap.md` Phase 4).

All screens read/write through the offline data layer (`fetchTable`,
`insertRow`, `updateRow`, `deleteRow`) via TanStack Query, scoped by the active
profile from `useProfile`.

> Visual parity: build every screen to match the web pixel-for-pixel using the
> tokens, glass materials, typography, card patterns, and chart styling in
> `docs/features/04-design-system.md`. Each screen's "Web ref" file is the
> authoritative layout - open it and reproduce its structure and spacing.

## 1. Dashboard - `/(app)/(tabs)/dashboard`

- Purpose: net worth headline, asset allocation, spending breakdown, net worth
  trend, recent transactions, Wealth Check teaser.
- Data: `assets`, `liabilities`, `transactions`, `snapshots`.
- Logic: `finance/portfolio.ts` (totals, allocation), `finance/format.ts`.
- Charts: allocation (pie), spending (bar), net-worth trend (line).
- Web ref: `src/app/dashboard/page.tsx`, `src/components/charts/*`,
  `src/components/portfolio-analytics.tsx`.

## 2. Assets - `/(app)/(tabs)/assets`

- Purpose: list assets grouped by asset class; add/edit/delete; show invested vs
  current and totals.
- Data: `assets`.
- Logic: grouping/totals from `portfolio.ts`; asset classes from
  `src/lib/constants.ts`.
- Web ref: `src/app/dashboard/assets/page.tsx`,
  `src/components/modals/add-asset-modal.tsx`.

## 3. Liabilities (Loans) - `/(app)/(tabs)/liabilities`

- Purpose: list liabilities; CRUD; show outstanding, interest, EMI.
- Data: `liabilities`.
- Web ref: `src/app/dashboard/liabilities/page.tsx`.

## 4. Transactions (Track) - `/(app)/(tabs)/transactions`

- Purpose: income/expense list with date + category filters; add/edit/delete.
- Data: `transactions`.
- Logic: `format.ts`; categories from `constants.ts`.
- Web ref: `src/app/dashboard/transactions/page.tsx`,
  `src/components/modals/add-transaction-modal.tsx`.

## 5. Budget - `/(app)/budget`

- Purpose: monthly budget per category; progress vs actual spend.
- Data: `budgets`, `transactions`.
- Web ref: `src/app/dashboard/budget/page.tsx`.

## 6. Parties - `/(app)/parties`

- Purpose: lent/borrowed contacts; net outstanding balance per party; party
  transaction history.
- Data: `parties`, `party_transactions`.
- Web ref: `src/app/dashboard/parties/page.tsx`,
  `src/components/modals/{add-party,add-party-transaction,edit-party}-modal.tsx`.

## 7. Goals - `/(app)/goals`

- Purpose: goal list with progress; target amount, target date, inflation;
  linked assets auto-progress.
- Data: `goals`, `assets`.
- Logic: `finance/goals.ts`.
- Web ref: `src/app/dashboard/goals/page.tsx`.

## 8. SIPs - `/(app)/sips`

- Purpose: recurring investment plans; add/edit; per-SIP reminder toggle.
- Data: `sips`.
- Web ref: `src/app/dashboard/sips/page.tsx`,
  `src/components/modals/add-sip-modal.tsx`.

## 9. Snapshots - `/(app)/snapshots`

- Purpose: net worth history (list + line chart); take a manual snapshot.
- Data: `snapshots` (newest 60).
- Web ref: `src/app/dashboard/snapshots/page.tsx`.

## 10. Health (Wealth Check) - `/(app)/health`

- Purpose: Wealth Check score; insurance + emergency fund inputs and guidance.
- Data: `health_checks`, `assets`, `liabilities`.
- Logic: `finance/wealth-check.ts`.
- Web ref: `src/app/dashboard/health/page.tsx`.

## 11. Profiles - `/(app)/profiles`

- Purpose: list/switch/add profiles (personal, spouse, etc.); set default.
- Data: `profiles`.
- Hook: port `src/hooks/use-profile.tsx`.
- Web ref: `src/app/dashboard/profiles/page.tsx`.

## 12. Settings - `/(app)/settings`

- Purpose: currency, theme, PIN/biometric lock toggle, sync status/trigger,
  account deletion, sign out.
- Data: local prefs + `profiles`; deletion spans all tables.
- Hooks: `use-currency`, theme, biometric (`docs/native/02-biometric-lock.md`).
- Web ref: `src/app/dashboard/settings/page.tsx`.
- Account deletion (Apple 5.1.1(v), required): the app calls
  `POST ${EXPO_PUBLIC_API_BASE_URL}/api/account/delete` with the Clerk Bearer
  token (one server call wipes all tables + the Clerk user, including the
  server-only `notifications`/`push_subscriptions` the app can't reach via RLS),
  then runs `clearAllStores()` and `signOut()` locally. Endpoint defined in
  `docs/backend/01-main-repo-changes.md` (section 6); data scope in
  `docs/release/03-privacy-terms.md`. Requires connectivity - disable the button
  and explain when offline.

## 13. Calculators - `/(app)/calculators` + `/(app)/calculators/[slug]`

- Purpose: standalone calculators (no account needed).
- Calculators: SIP, lumpsum, FD, XIRR, step-up SIP, HRA, tax regime.
- Logic: `finance/calculators.ts` (pure, reused verbatim).
- Web ref: `src/components/tools/*`, `src/lib/tools.ts`.

## Shared UI to build

- Profile switcher, notification bell, offline/sync indicator
  (`src/components/offline-indicator.tsx`), toast, confirm dialog, custom select,
  category icon, amount input (with currency from `useCurrency`).
