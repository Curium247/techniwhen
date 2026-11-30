# Changelog

All notable changes to **techniwhen** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
