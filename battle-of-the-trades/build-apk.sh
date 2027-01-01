#!/usr/bin/env bash
# Builds dist/battle-of-the-trades.apk. Needs a JDK and ANDROID_HOME with platforms;android-35 and build-tools;35.0.0.
# Keep android/release.keystore (git-ignored): updates only install over the top when signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"
BT="$ANDROID_HOME/build-tools/35.0.0"; JAR="$ANDROID_HOME/platforms/android-35/android.jar"
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
KEY=android/release.keystore; PASS="${KEYSTORE_PASS:-tradesdev}"
mkdir -p "$OUT/assets" "$OUT/cls" dist; cp index.html art.js three.min.js "$OUT/assets/"
"$BT/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest android/AndroidManifest.xml -A "$OUT/assets" -o "$OUT/a.apk" "$OUT/res.zip"
javac --release 11 -cp "$JAR" -d "$OUT/cls" $(find android/src -name '*.java')
"$BT/d8" --release --min-api 27 --lib "$JAR" --output "$OUT" $(find "$OUT/cls" -name '*.class')
(cd "$OUT" && zip -q a.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/a.apk" "$OUT/b.apk"
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -alias game -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Battle of the Trades"
"$BT/apksigner" sign --ks "$KEY" --ks-pass "pass:$PASS" --out dist/battle-of-the-trades.apk "$OUT/b.apk"
rm -f dist/*.idsig
"$BT/apksigner" verify --verbose dist/battle-of-the-trades.apk
