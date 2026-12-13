#!/usr/bin/env bash
# Builds the techniwhen Android APK without Gradle:
#   web bundle (Vite, android mode) -> aapt2 -> javac -> dx -> zipalign -> apksigner
#
# Requirements (Ubuntu): aapt, dalvik-exchange, zipalign, apksigner, android-sdk-platform-23, JDK, Node.
#   ANDROID_JAR      platform jar used for resource linking (default: android-23 from apt)
#   ANDROID_API_JAR  newer framework jar for compiling Java (e.g. Robolectric android-all API 34)
#   KEYSTORE / KEYSTORE_PASS / KEY_ALIAS  signing key (a local one is generated if missing)
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
OUT="$HERE/build"
ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
ANDROID_API_JAR="${ANDROID_API_JAR:?set ANDROID_API_JAR to an API 26+ android jar (e.g. robolectric android-all)}"
KEYSTORE="${KEYSTORE:-$HERE/techniwhen-release.keystore}"
KEYSTORE_PASS="${KEYSTORE_PASS:-techniwhen}"
KEY_ALIAS="${KEY_ALIAS:-techniwhen}"
VERSION_NAME="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$HERE/AndroidManifest.xml")"

echo "==> 1/7 Web bundle"
if [[ "${SKIP_WEB:-0}" != "1" ]]; then
  (cd "$ROOT/web" && npm run --silent build:android)
fi

rm -rf "$OUT"
mkdir -p "$OUT/res" "$OUT/gen" "$OUT/classes" "$OUT/assets/web"
cp -r "$ROOT/web/dist-android/." "$OUT/assets/web/"
# PWA-only files are not needed inside the APK
rm -f "$OUT/assets/web/sw.js"

echo "==> 2/7 Compile resources"
aapt2 compile --dir "$HERE/res" -o "$OUT/res/compiled.zip"

echo "==> 3/7 Link resources + manifest"
aapt2 link \
  -I "$ANDROID_JAR" \
  --manifest "$HERE/AndroidManifest.xml" \
  --java "$OUT/gen" \
  --min-sdk-version 26 --target-sdk-version 34 \
  -A "$OUT/assets" \
  -o "$OUT/unsigned-base.apk" \
  "$OUT/res/compiled.zip"

echo "==> 4/7 Compile Java"
find "$HERE/src" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 \
  -bootclasspath "$ANDROID_API_JAR:$ANDROID_JAR" \
  -d "$OUT/classes" @"$OUT/sources.txt"

echo "==> 5/7 Dex"
dalvik-exchange --dex --min-sdk-version=26 --output="$OUT/classes.dex" "$OUT/classes"

echo "==> 6/7 Package + align"
cp "$OUT/unsigned-base.apk" "$OUT/unaligned.apk"
(cd "$OUT" && zip -q -j unaligned.apk classes.dex)
zipalign -p -f 4 "$OUT/unaligned.apk" "$OUT/aligned.apk"

echo "==> 7/7 Sign"
if [[ ! -f "$KEYSTORE" ]]; then
  keytool -genkeypair -noprompt -keystore "$KEYSTORE" -storepass "$KEYSTORE_PASS" -keypass "$KEYSTORE_PASS" \
    -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=techniwhen, OU=techniwhen, O=techniwhen, C=IL" >/dev/null 2>&1
fi
APK="$OUT/techniwhen-$VERSION_NAME.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KEYSTORE_PASS" --ks-key-alias "$KEY_ALIAS" \
  --min-sdk-version 26 --out "$APK" "$OUT/aligned.apk"
apksigner verify --print-certs "$APK" | head -3
echo "APK: $APK ($(du -h "$APK" | cut -f1))"
