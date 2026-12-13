## techniwhen v3.0.0: Android App with Background Sync + Hand-Drawn Colorful UI

Both apps are **v3.0.0** and share one schedule engine, so they follow exactly the same rules.

| App | Download |
|---|---|
| 🤖 **Android (APK)**, Android 8.0+ | [**techniwhen-v3.0.0.apk**](techniwhen-v3.0.0.apk) |
| 🌐 **Web app (PWA)**, Cloudflare Workers | build from `web/` (`npm run build`) |

![techniwhen v3.0.0](../../docs/screenshots/v3-ui-preview.png)

### What's New
- **New Android app (`android-apk/`)**, replacing the legacy v1.0.0:
  - Runs the **same parser, filters, merging and notification rules** as the web app.
  - Fetches the school site directly on the phone, with offline fallbacks (saved copy, then built-in backup data).
  - **Background running** even when the app is closed: every 30 min between `06:00–17:00` plus once at `22:00`. Retries after 10 minutes when offline during the day, and re-arms after a reboot or an app update.
  - Android notifications for new cancellations, substitutions and exams within 7 days. Tapping one opens the right tab.
- **Hand-drawn "Sketchbook" redesign** (web + Android): bundled Hebrew handwriting fonts (*Playpen Sans Hebrew*, *Gveret Levin*), ink outlines, wobbly corners, washi tape, a marker color per subject, and 6 colorful themes: **מחברת** (notebook, default), **צבעי מים**, **לוח גיר**, **שרטוט**, **לילה צבעוני**, **שחור OLED**.
- New hand-drawn app icon. Service Worker cache bumped to `v3.0.0`.

### Installing the APK
1. Download `techniwhen-v3.0.0.apk` on your phone and open it. Allow installs from this source when Android asks.
2. Allow notifications when the app asks.
3. On phones with aggressive battery savers (Xiaomi, Samsung and others), set techniwhen's battery usage to **Unrestricted** so background updates arrive on time.

The APK installs as `com.techniwhen.app`, next to the legacy v1.0.0 app (which you can uninstall).

See the [CHANGELOG](https://github.com/Curium247/techniwhen/blob/main/CHANGELOG.md#300---2026-12-13) for full details.
