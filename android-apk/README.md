# techniwhen — Android APK (v3.0.0)

A native Android shell around the techniwhen web app, so the APK applies **exactly the
same rules** as the web app (same parser, filters, merging and notification logic).

- **UI**: the Vite bundle (`web/`, built with `--mode android`) served from APK assets at
  `https://appassets.androidplatform.net/` inside a WebView, with the hand-drawn
  "Sketchbook" themes.
- **Data**: school pages are fetched natively (`/__native/upstream`, no CORS) and parsed
  on-device with `web/src/worker/bundleBuilder.ts`, the same builder the Cloudflare
  Worker uses.
- **Background**: `SyncJobService` (JobScheduler) loads `bg.html` in a headless WebView
  every 30 min between 06:00–17:00 and once at 22:00, then posts Android notifications
  for new cancellations, substitutions and exams coming up within 7 days. It re-arms
  after a reboot or an app update.
- **Storage**: durable key/value files (`KvStore`) shared by the UI and the background job.

## Build

```bash
sudo apt-get install aapt dalvik-exchange zipalign apksigner android-sdk-platform-23
# any API 26+ framework jar for compiling Java, e.g. Robolectric's android-all (Maven Central)
ANDROID_API_JAR=/path/to/android-all-14-robolectric-10818077.jar ./android-apk/build.sh
```

Output: `android-apk/build/techniwhen-<version>.apk`. A local signing key
(`techniwhen-release.keystore`, git-ignored) is generated on the first build. Keep it, because
updates must be signed with the same key.
