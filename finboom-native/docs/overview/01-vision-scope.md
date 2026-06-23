# Vision & Scope

## Goal

Build **FinBoom** as a **true native mobile app** for Android and iOS using
React Native (Expo) and TypeScript. This is **not** a PWA/WebView wrapper. The
app recreates the FinBoom experience with native UI and keeps **full
offline-first parity** from version one.

The existing backend is reused unchanged:

- **Supabase** (Postgres + Row Level Security) for data.
- **Clerk** for authentication.
- **Vercel** API routes + cron jobs for server-side automation (notifications,
  snapshots, blog, exchange rates).

## Why native (vs. the PWA wrapper we rejected)

- Full control over native UX: gestures, transitions, haptics, biometric lock,
  true background push, app-store presence.
- No WebView limitations (iOS web push restrictions, scroll/keyboard quirks).
- Native performance for lists and charts.

The trade-off we accepted: the web UI is **rebuilt** natively. We offset most of
that cost by reusing all framework-agnostic TypeScript (finance math, types) and
porting the proven offline engine.

## In scope for v1

Feature parity with the current app's core surfaces:

- Authentication (sign in / sign up / sign out) via Clerk.
- Dashboard: net worth, allocation, spending, trend.
- Assets, Liabilities, Transactions (full CRUD).
- Budgets, Parties (lent/borrowed), Goals, SIPs.
- Snapshots (net worth history), Health (Wealth Check score).
- Profiles (personal/spouse/etc.), Settings (currency, theme, PIN/biometric).
- Calculators (SIP, lumpsum, FD, XIRR, step-up SIP, HRA, tax regime).
- **Full offline-first**: local SQLite cache, optimistic writes, mutation queue,
  delta sync, automatic reconciliation.
- Native push notifications (SIP reminders, budget alerts, weekly summary,
  milestones).
- Biometric / PIN app lock.

## Out of scope for v1 (defer)

- Blog reading experience (web has a Sanity-backed blog). Optional later via an
  in-app browser or a read-only native list.
- Family sharing UI (the `shared_access` table exists but has no UI on web yet).
- Live market price integrations.
- CSV/Excel import (web uses `xlsx`; revisit with a native file picker later).

## Definition of "parity"

A user who uses the web app should find every core workflow present, with the
same data (same Supabase rows), the same numbers (same finance logic), and the
same offline resilience (edit fully offline, sync on reconnect).

## Success criteria

- Cold-start to dashboard works fully offline after first sync.
- A write made offline appears immediately and syncs on reconnect with no
  duplicates.
- Push notification arrives with the app closed on both platforms.
- App passes Apple and Google review and ships to both stores.

## Related docs

- Tech stack: `docs/overview/02-tech-stack.md`
- Roadmap: `docs/overview/03-roadmap.md`
- Architecture: `docs/architecture/01-system-architecture.md`
