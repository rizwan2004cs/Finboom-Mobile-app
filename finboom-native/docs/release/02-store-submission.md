# Store Submission

Build and ship with EAS. Being a genuinely native app (not a WebView wrapper)
lowers Apple's "minimum functionality" (4.2) risk.

## Accounts

- Apple Developer Program - $99/yr.
- Google Play Console - $25 one-time.
- Expo account (free) for EAS.

## eas.json profiles

```json
{
  "build": {
    "development": { "developmentClient": true, "distribution": "internal" },
    "preview": { "distribution": "internal" },
    "production": { "autoIncrement": true }
  },
  "submit": { "production": {} }
}
```

## Build

```bash
eas build --profile production --platform ios
eas build --profile production --platform android
```

EAS manages signing credentials (APNs key, FCM, keystore). Let EAS generate and
store the Android keystore, or upload your own - back it up either way.

## Submit

```bash
eas submit --profile production --platform ios       # -> App Store Connect / TestFlight
eas submit --profile production --platform android    # -> Play Console
```

## Versioning

- `version` in `app.config.ts` (user-facing, e.g. `1.0.0`).
- iOS `buildNumber` / Android `versionCode` - `autoIncrement: true` bumps them
  per build.

## Beta testing

- iOS: TestFlight (internal + external testers).
- Android: Play internal testing track, then closed/open testing.

## Required store metadata

- iOS Privacy Nutrition Labels - declare data collected (see
  `docs/release/03-privacy-terms.md`).
- Google Play Data Safety form - same categories.
- Privacy policy URL + support URL (required by both).
- Screenshots per device class (use simulator/emulator - free).
- App description, keywords, category (Finance).

## Review gotchas (finance app)

- In-app account deletion MUST work (Apple 5.1.1(v)) - see Settings spec.
- Don't imply banking/regulated services; it's a personal tracker.
- Provide a test account for reviewers (Clerk login) if sign-in is required.

## DoD

Production builds uploaded; app passes review and is live on both stores.
