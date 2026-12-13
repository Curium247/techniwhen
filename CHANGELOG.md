# Changelog

All notable changes to **techniwhen** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [3.0.0] - 2026-12-13

### Added — Sketchbook Studio Edition (Web PWA + Side-by-Side Android APK `com.techniwhen.studio`)
- **Sketchbook Studio Android APK (`releases/v3.0.0/techniwhen-v3.0.0-studio.apk`)**: Installable side-by-side (`com.techniwhen.studio`, label `techniwhen Studio`, `versionCode 301`) alongside the classic `techniwhen-v3.0.0.apk` (`com.techniwhen.app`) as a distinct app style, plus Windows build script (`android-apk/build-windows.ps1` + pure-Python 4-byte `android-apk/zipalign.py`).
- **16 Themes + 3 UI Styles (`SettingsSheet.tsx`, `themes.ts`, `sketchbook.css`)**:
  - All 6 Sketchbook themes (**מחברת**, **צבעי מים**, **לוח גיר**, **שרטוט**, **לילה צבעוני**, **שחור OLED**) + 4 new creative themes (**שקיעה חמה**, **מאצ'ה בוטני**, **נייר קראפט**, **סייבר סינת'ווייב**) + 6 Classic/Catppuccin themes.
  - 3 selectable UI style modes: **סקצ'בוק** (hand-drawn ink outlines & marker shadows), **נעים** (soft rounded paper), and **נקי** (clean modern minimal), with live visual preview cards in Settings.
- **Hand-Drawn SVG Illustrations & Animations (`SketchIllustrations.tsx`, `app.css`)**:
  - Theme-adaptive SVG illustrations for empty states across all tabs, animated gliding paper airplane on live progress & sync, floating doodle stickers, and task check-off animations (all honoring `prefers-reduced-motion`).
- **Live "Now & Next Lesson" Card (`LiveNowCard.tsx`, `scheduleEngine.ts`)**: Real-time countdown, progress bar, break timer, end-of-day badge, and tomorrow's first lesson preview (skipping cancelled lessons).
- **Monthly Exam Calendar + 1-Click `.ics` Export (`ExamCalendar.tsx`, `icsExport.ts`)**: Interactive RTL Sunday–Saturday monthly calendar in Exams plus RFC-5545 `.ics` calendar export (`Asia/Jerusalem` timezone + reminders) for both Exams and weekly Schedule.
- **Personal Homework & Exam Checklists (`TasksView.tsx`, `DetailSheet.tsx`)**: Dedicated `משימות` tab plus inline checklists inside lesson and exam detail sheets (stored strictly locally on device and wiped by "מחק את כל הנתונים שלי").
- **Desktop Sidebar, Spotlight Quick Search & Notification Center (`App.tsx`, `QuickSearchModal.tsx`, `NotificationCenterSheet.tsx`)**: Responsive desktop sidebar (`>= 900px`) + mobile 5-tab floating nav, `Ctrl+K` instant search across lessons/teachers/rooms/exams/changes/events/tasks, in-app notification history drawer, and customizable multi-day exam reminder intervals (`[7, 3, 1, 0]` synced to browser, Android background job, and Python daemon).

### Added — Classic Sketchbook Android APK (`com.techniwhen.app`)
- **Android app v3.0.0 (`android-apk/`)** — native Android APK (`com.techniwhen.app`, Android 8.0+), replacing the legacy v1.0.0 Kotlin app:
  - Runs the **same schedule engine, parser, filters and notification rules** as the web app (the web bundle is built in `--mode android` and served from APK assets in a WebView).
  - Fetches `techni.shahaf.site` directly on the device (no server needed) and parses it locally, with the same offline fallbacks (saved copy → built-in seed data).
  - **True background running**: a JobScheduler job runs the shared logic in a headless WebView every 30 min between `06:00–17:00` plus once at `22:00`, retries after 10 minutes when offline during the day, and re-arms after reboot or app update.
  - Native Android notifications for new cancellations, substitutions and exams within 7 days. Tapping one opens the matching tab. Asks for notification permission on first launch (Android 13+).
  - Durable on-device storage shared by the UI and the background job, Android back-button support, and status/navigation bars tinted to the active theme.
  - Gradle-free build script (`android-apk/build.sh`: aapt2 → javac → dx → zipalign → apksigner).
- **Shared bundle builder** (`web/src/worker/bundleBuilder.ts`) used by both the Cloudflare Worker and the Android app, with new Vitest coverage.

### Changed
- **Hand-drawn "Sketchbook" UI redesign** (web + Android):
  - Handwritten Hebrew fonts bundled offline (*Playpen Sans Hebrew* + *Gveret Levin*). Google Fonts are no longer loaded.
  - Ink outlines, wobbly hand-drawn corners, hard offset shadows, highlighter headings, washi-tape cards, and a per-subject marker color for every lesson.
  - Six new colorful themes (old theme IDs are kept, so saved settings still work): **מחברת** (notebook, new default), **צבעי מים**, **לוח גיר**, **שרטוט**, **לילה צבעוני**, **שחור OLED**.
  - New hand-drawn app icon (PWA + Android).
- Service Worker cache bumped to `v3.0.0`.

---

## [2.8.0] - 2026-12-02

### Added
- **Python Background Notification & Web Push Service (`notifier/`)**:
  - Standalone Python 3 background daemon (`notifier/server.py`, `vapid_keys.py`, `schedule_checker.py`, `push_sender.py`, `storage.py`) with EC P-256 VAPID Web Push (`pywebpush`), native Windows Desktop Toast support, SQLite persistence, and battery-saving scheduler (`06:00–17:00` every 30 min + once at `22:00`).
  - Cloudflare Worker `/api/push/*` proxy (`web/src/worker/index.ts`) forwarding to configurable `PUSH_SERVICE_URL` with graceful `503` offline fallback, plus automatic client Push subscription and settings sync (`pushClient.ts`, `sw.js` `v2.8.0`).
  - Right-to-Deletion API (`POST /api/push/delete-data`) and in-app **"מחק את כל הנתונים שלי"** button with 2-step confirmation clearing server rows, Web Push subscription, `localStorage`, `IndexedDB`, and `Cache Storage`.
- **Israeli Legal Compliance & Accessibility (`ת"י 5568 / WCAG 2.1 AA`)**:
  - Added [TERMS.md](TERMS.md) (non-affiliation disclaimer, AS-IS notice, Communications Law Amendment 40 anti-spam, Copyright Law 2007 / MIT) and [ACCESSIBILITY.md](ACCESSIBILITY.md).
  - Updated [PRIVACY.md](PRIVACY.md) and in-app **Settings → אודות** (`v2.8`) for Israel's Protection of Privacy Law 5741-1981 & Amendment 13 (Section 11 voluntary opt-in Push disclosures, minors' privacy note, and deletion right).
  - Added Skip-to-Content link (`דלג לתוכן הראשי`), `@media (prefers-reduced-motion: reduce)`, and **`טקסט מוגדל (נגישות)`** large-text toggle in Settings.

### Changed
- Simplified Settings UI by removing the manual background test button and hiding internal Python/Service Worker status rows while keeping background sync running silently.

---

## [2.6.0] - 2026-11-30

### Added
- **True Background Execution & Sync Engine** (`sw.js` `v2.6.0`, `backgroundSync.ts`):
  - **Periodic Background Sync (`periodicsync`)** on supported installed PWAs (Chrome/Edge) respecting the battery-saving schedule (`06:00–17:00` every 30 min + once at `22:00`).
  - **One-Off Background Sync (`sync`)** to automatically retry offline failures in the background once connectivity returns.
  - **Dedicated Web Worker Timer** so minimized/background browser tabs stay accurately scheduled without main-thread throttling (Chrome & Firefox).
  - **Shared IndexedDB State (`techniwhen-bg-db`)** syncing settings, seen change/exam IDs, and background-fetched schedules between the Service Worker and app, plus `BroadcastChannel` live updates, `visibilitychange` resume catch-up, direct background OS notifications, and App Icon Badging (`setAppBadge`).
  - **Settings Background Controls**: toggle for background execution, live capability/last-sync status display, and an on-demand **Test Background Sync** button.
- Live clickable GitHub link in Settings → About (`Curium247/techniwhen`).

---

## [2.5.0] - 2026-11-29

### Added
- **About Page in Settings** (`AboutView.tsx`): displays app identity, creator credit (configurable via `VITE_APP_CREATOR`, defaulting to `Curium`), collapsible Privacy Policy, Open Source Policy with stack credits, and a GitHub repository placeholder ("Coming Soon").
- Repository documentation, open-source policies, and CI workflow.

---

## [2.4.0]

### Changed
- **Cancellations & Substitutions Display**: Schedule changes now fully replace the original lesson card in place instead of showing a partial overlay.
- Consecutive identical changes (e.g. multi-hour cancellations or substitutions) are merged into a single compressed card.
- Teacher substitutions now display the subject name alongside the substitute teacher; cancellations hide the subject name for clarity.

---

## [2.3.0]

### Changed
- **Lesson Compression Always On**: Consecutive identical lesson merging is now always enabled; the manual toggle was removed from Settings.
- **Homeroom-Split Group Filtering**: In homeroom-split יח"ל groups, only your own class's teacher is shown.

### Fixed
- School-wide events are never hidden by subject or יח"ל filters.

---

## [2.2.0]

### Changed
- **Exam Room Display**: Exams now show only your selected class's room row rather than listing rooms for every participating class.

### Added
- `"לכל הכיתות"` badge for class-agnostic exams.

---

## [2.1.0]

### Fixed
- **Strict Class-Only Exams**: Prevented exams belonging to other classes from leaking into your class's exam list.
- Fixed edge cases in consecutive-lesson compression.

---

## [2.0.0]

### Added
- **PWA Rewrite on Cloudflare Workers** (`web/`): Full rewrite using React, TypeScript, Vite, and Cloudflare Workers (`/api/classes`, `/api/schedule`).
- **GNOME / iOS-Style UI**: Clean RTL Hebrew interface with dark/light & Catppuccin themes.
- **Subject & Track Filters**: Per-subject יח"ל picker plus toggles for `לשון עולים` and `פיזיקה 5 יח"ל`.
- **Consecutive Lesson Compression**: Automatically merges consecutive identical lessons into a single time-range card.
- **In-Place Schedule Changes**: Live cancellations and substitutions replace affected lessons directly in the daily/weekly view.
- **Battery-Saving Background Sync**: Syncs every 30 minutes between 06:00–17:00 plus a 22:00 evening check, with offline Service Worker caching.
- **Cross-Platform Install**: Installable as a PWA on Chrome, Firefox, and Safari (iOS/Android/Desktop).

---

## [1.0.0]

### Added
- **Native Android App** (`app/`): Built with Kotlin and Jetpack Compose targeting all classes `ט'–יב'` from `techni.shahaf.site`.
- **Views**: Daily/weekly schedule calendar, live cancellations & substitutions, and upcoming exams list.
- **Sync & Offline Cache**: 5-minute foreground/background sync with local offline cache.
- **6 Built-in Themes**: Black, White, Catppuccin Latte, Catppuccin Frappé, Catppuccin Macchiato, and Catppuccin Mocha.
- **Notifications & Branding**: Change notifications and custom light-blue reminder + airplane icon (`assets/icons/`).
