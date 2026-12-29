# Building and running FinBoom on Android

Prerequisites: Android Studio (it bundles a JDK and the SDK), an emulator or a phone, Node 22+.

```sh
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
cp .env.example .env.local        # fill in the values (production Clerk key, Supabase, API base)
npx expo run:android              # builds, installs and starts Metro
```

Things that tripped the first build:

- **Gradle version.** React Native's Gradle plugin uses Kotlin 2.1, which cannot run under Gradle 9. The
  wrapper is pinned to Gradle 8.14.3.
- **Gradle download from Java.** On some networks Java cannot reach GitHub's download host while `curl`
  can. Download `https://services.gradle.org/distributions/gradle-8.14.3-bin.zip`, check it against the
  `.sha256` next to it, and put it in `~/.gradle/wrapper/dists/gradle-8.14.3-bin/<hash>/` (the folder the
  wrapper creates).
- **Metro and the folder name.** If the app keeps running old code after you edit files, restart Metro
  with `npx expo start --dev-client --clear`; its file watcher can miss changes in a folder whose name ends
  in a space.
- **Clerk.** Turn on "Native applications" for the Clerk instance (Dashboard > Configure > Native
  applications), or sign-in fails with "The Native API is disabled for this instance".

Pure-logic tests (no device needed): `npm test`.
