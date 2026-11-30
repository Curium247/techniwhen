# Android Environment & Build Toolchain Specification (`techniwhen`)

## 1. Overview

The legacy Android app (`v1.0.0`, located in `app/` and the root Gradle files) can be built using standard Android SDK & JDK 17–25 toolchains, or with a portable offline toolchain placed under `tools/` (gitignored).

---

## 2. Toolchain Requirements

| Component | Recommended Configuration | Notes |
|---|---|---|
| **`JAVA_HOME`** | JDK 17–25 (e.g. Android Studio JBR or Eclipse Adoptium) | Required to run Gradle `9.6.0`. |
| **`ANDROID_HOME`** | Path to Android SDK (e.g. `%LOCALAPPDATA%\Android\Sdk` or `./tools/android-sdk`) | Requires `platforms/android-37` (or `35`), `build-tools/36.0.0`, and `platform-tools`. |
| **Debug / Release Keystore** | Provided via `ANDROID_KEYSTORE_PATH` (or default Android debug keystore) | Never commit `.keystore` or `.jks` files to git. |
| **Gradle Wrapper** | `./gradlew` (Linux/macOS) or `.\gradlew.bat` (Windows) | Uses Gradle `9.6.0` (`gradle/wrapper/gradle-wrapper.properties`). |

---

## 3. Project Configuration

### 3.1 `local.properties` (Gitignored)
Create `local.properties` in the repository root pointing to your local Android SDK:
```properties
sdk.dir=/path/to/android-sdk
```
On Windows (escape backslashes):
```properties
sdk.dir=C\:\\Users\\<your-user>\\AppData\\Local\\Android\\Sdk
```

### 3.2 `gradle.properties`
```properties
org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.compiler.execution.strategy=in-process
```
If you use a custom `aapt2` binary, you can pass `-Pandroid.aapt2FromMavenOverride=/path/to/aapt2` on the command line or set it in your user-level `~/.gradle/gradle.properties`.

### 3.3 Root `build.gradle.kts` Plugins
```kotlin
plugins {
    id("com.android.application") version "9.5.1" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.10" apply false
}
```
*(Note: With AGP `9.5.1`, built-in Kotlin support is enabled by default in `com.android.application`, so `org.jetbrains.kotlin.android` is omitted.)*

### 3.4 `app/build.gradle.kts` Signing Configuration
`app/build.gradle.kts` reads optional signing environment variables so no keystore paths or credentials are hardcoded:
- `ANDROID_KEYSTORE_PATH` — path to `.keystore` / `.jks` file (falls back to default debug keystore if unset)
- `ANDROID_KEYSTORE_PASSWORD` — keystore password
- `ANDROID_KEY_ALIAS` — key alias
- `ANDROID_KEY_PASSWORD` — key password

---

## 4. Build & Verification Commands

### 4.1 Build Debug APK
From the repository root:
```bash
./gradlew assembleDebug
```
Or on Windows PowerShell:
```powershell
.\gradlew.bat assembleDebug
```
For offline builds with a local Gradle cache:
```powershell
.\gradlew.bat assembleDebug --no-daemon --offline
```

### 4.2 Inspect & Verify the Generated APK
```bash
# Inspect APK manifest badging, permissions, and launchable activity
aapt2 dump badging app/build/outputs/apk/debug/app-debug.apk

# Verify APK cryptographic signatures (V1 / V2 / V3)
apksigner verify app/build/outputs/apk/debug/app-debug.apk
```
