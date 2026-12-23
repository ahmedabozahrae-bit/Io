#!/usr/bin/env bash
set -euo pipefail

# ASHFALL: ZERO — Automated Android APK Builder (outputs to apk/ASHFALL-ZERO.apk)
# Requires: Node.js 20+, Java JDK 21+, Android SDK (ANDROID_HOME set)

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> [1/5] Building production web bundle & auto-updating service worker..."
npm run build

echo "==> [2/5] Installing Capacitor 7 Android tooling..."
npm install --no-save --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7

echo "==> [3/5] Copying Capacitor config..."
cp apk/capacitor.config.json capacitor.config.json

if [ ! -d "android" ]; then
  echo "==> [4/5] Initializing Android native project..."
  npx cap add android
else
  echo "==> [4/5] Syncing latest updates into Android native project..."
  npx cap sync android
fi

APP_VERSION="1.6.0"
VERSION_CODE="7"

sed -i.bak "s/versionCode [0-9]*/versionCode ${VERSION_CODE}/" android/app/build.gradle && rm -f android/app/build.gradle.bak
sed -i.bak "s/versionName \"[^\"]*\"/versionName \"${APP_VERSION}\"/" android/app/build.gradle && rm -f android/app/build.gradle.bak
if ! grep -q 'screenOrientation=' android/app/src/main/AndroidManifest.xml; then
  sed -i.bak 's/android:launchMode=/android:screenOrientation="sensorLandscape" android:launchMode=/' android/app/src/main/AndroidManifest.xml && rm -f android/app/src/main/AndroidManifest.xml.bak
fi

echo "==> [5/5] Compiling ASHFALL: ZERO v${APP_VERSION} (build ${VERSION_CODE}) Android APK with Gradle..."
chmod +x android/gradlew
(cd android && ./gradlew assembleDebug)

OUT_APK="apk/ASHFALL-ZERO.apk"
cp android/app/build/outputs/apk/debug/app-debug.apk "$OUT_APK"
echo ""
echo "DONE! Single installable APK saved to: $OUT_APK"
