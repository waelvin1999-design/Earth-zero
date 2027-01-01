# MMA Manager

A landscape Android game: run a fight gym, develop prospects from youth to pro, and fight across promotions.

- **Install:** copy `MMA-Manager.apk` to an Android phone (7.0+), open it and allow "install unknown apps".
- **Play in a browser:** open `index.html` (the same game the APK bundles).
- **Rebuild the APK:** `cd android && gradle assembleRelease` (needs the Android SDK; `local.properties` → `sdk.dir=...`).
  The web files are copied into the APK automatically. `app/mma.keystore` signs every build with the same key,
  so updates install over the old version and keep your save.
