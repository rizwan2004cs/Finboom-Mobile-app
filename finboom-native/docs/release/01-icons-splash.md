# Icons & Splash

Expo generates platform icon sizes from a single master, so this is simpler than
the web/Capacitor flow.

## Master assets

- `assets/icon.png` - 1024x1024, no transparency (Apple rejects alpha).
- `assets/adaptive-icon.png` - 1024x1024 foreground for Android adaptive icon
  (safe zone centered).
- `assets/splash.png` - centered logo on a solid background.

Export from the existing web SVGs (`public/icons/icon-512.svg`,
`icon-512-light.svg`) at high resolution using Inkscape or any SVG-to-PNG tool.

## Canonical app.config.ts

This is the single source of truth for app configuration (other docs reference
it instead of redefining pieces). Fill in `extra.eas.projectId` after
`eas init`.

```ts
export default {
  expo: {
    name: "FinBoom",
    slug: "finboom",
    scheme: "finboom",                 // deep links (notification taps)
    version: "1.0.0",
    orientation: "portrait",           // matches the web portrait-primary manifest
    userInterfaceStyle: "automatic",   // light/dark
    icon: "./assets/icon.png",
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#f5f5f7",
    },
    ios: {
      bundleIdentifier: "com.finboom.app",
      supportsTablet: true,
      infoPlist: {
        // Required because the app uses Face ID (expo-local-authentication).
        NSFaceIDUsageDescription:
          "FinBoom uses Face ID to unlock the app and protect your financial data.",
        // Required so closed-app push is delivered.
        UIBackgroundModes: ["remote-notification"],
      },
    },
    android: {
      package: "com.finboom.app",
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#f5f5f7",
      },
    },
    plugins: [
      "expo-secure-store",
      "expo-local-authentication",
      ["expo-splash-screen", {
        backgroundColor: "#f5f5f7",
        image: "./assets/splash.png",
        dark: { backgroundColor: "#000000" },
      }],
      ["expo-notifications", { icon: "./assets/notification-icon.png" }],
    ],
    extra: {
      eas: { projectId: "<from `eas init`>" }, // required by getExpoPushTokenAsync
    },
  },
};
```

## Generate native projects

```bash
npx expo prebuild         # writes ios/ and android/ with icons + splash baked in
```

(Only needed for bare/local builds; EAS Build does this in the cloud.)

## Store listing graphics (separate from app icon)

- Google Play: 512x512 icon + 1024x500 feature graphic.
- App Store: no separate icon upload (taken from the build), but you need
  screenshots per device size.

See `docs/release/02-store-submission.md` for screenshots.

## DoD

App shows the correct icon on the home screen and a themed splash on launch,
both light and dark.
