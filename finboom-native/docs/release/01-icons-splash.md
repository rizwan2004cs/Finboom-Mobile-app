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

## app.config.ts

```ts
export default {
  expo: {
    icon: "./assets/icon.png",
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#e8eaf0",
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#e8eaf0",
      },
      package: "com.finboom.app",
    },
    ios: { bundleIdentifier: "com.finboom.app" },
    userInterfaceStyle: "automatic", // light/dark
    plugins: [
      ["expo-splash-screen", { backgroundColor: "#e8eaf0", image: "./assets/splash.png", dark: { backgroundColor: "#0a0a0a" } }],
    ],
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
