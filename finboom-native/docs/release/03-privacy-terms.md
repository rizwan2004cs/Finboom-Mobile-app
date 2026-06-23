# Privacy Policy & Terms

Both stores REQUIRE a public privacy policy URL; finance apps are scrutinized
harder. The web app currently has neither, so this is a launch blocker shared
with the main repo.

## Where to host (main repo, free)

Add `src/app/privacy/page.tsx` and `src/app/terms/page.tsx` to the existing
Next.js app so they are served at `https://<domain>/privacy` and `/terms`. Use
those URLs in both store listings and link them from in-app Settings.

## Data collected (declare in both store forms)

- Identity: email / name via Clerk (authentication).
- Financial data the user enters: assets, liabilities, transactions, goals,
  budgets, parties, SIPs, snapshots, health-check inputs (stored in Supabase).
- Push device token (for notifications) in `device_tokens`.
- Device/diagnostic info (if you enable analytics/crash reporting).

State clearly: data is used only to provide the app; it is not sold; processors
are Clerk, Supabase, Vercel, and the push provider (Expo/FCM/APNs).

## Privacy Nutrition Labels (Apple) / Data Safety (Google)

Map the above to each store's categories: "Financial Info", "Contact Info",
"Identifiers". Mark whether each is linked to the user (yes) and used for
tracking (no).

## Account deletion (Apple Guideline 5.1.1(v)) - required

- Provide in-app deletion in Settings.
- It must remove ALL the user's rows across every table (assets, liabilities,
  transactions, goals, budgets, parties, party_transactions, snapshots,
  health_checks, sips, profiles, device_tokens, notifications, push
  subscriptions). The web ROADMAP notes the current delete misses some tables -
  fix that here so deletion is complete.

## Contact

Use the existing support contact from the repo's `CODE_OF_CONDUCT.md`:
`rizwan@pacificarc.com`.

## DoD

`/privacy` and `/terms` are live and linked from Settings; store privacy forms
completed; in-app account deletion fully wipes the user's data.
