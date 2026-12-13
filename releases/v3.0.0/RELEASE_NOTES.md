## techniwhen v3.0.0: Sketchbook Edition — Web PWA & Two Android App Styles

Both Android APKs and the Cloudflare Workers Web PWA are **v3.0.0** and share one schedule engine, so they apply the exact same parsing, filtering, merging, and notification rules.

### Choose Your App Style

| App / Style | Package / Platform | Download | Highlights |
|---|---|---|---|
| 🎨 **Android APK — Sketchbook Studio** | `com.techniwhen.studio` (Android 8.0+) | [**techniwhen-v3.0.0-studio.apk**](techniwhen-v3.0.0-studio.apk) | 16 themes, 3 UI styles (`סקצ'בוק` / `נעים` / `נקי`), custom hand-drawn SVG illustrations & animations, Live "Now & Next Lesson", Monthly Exam Calendar + `.ics` export, Personal Homework/Exam Checklists, Quick Search (`Ctrl+K`), Notification Center & customizable exam reminder days |
| 🤖 **Android APK — Classic Sketchbook** | `com.techniwhen.app` (Android 8.0+) | [**techniwhen-v3.0.0.apk**](techniwhen-v3.0.0.apk) | Lightweight hand-drawn Sketchbook experience with the 6 core themes |
| 🌐 **Web App (PWA)** | Chrome, Edge, Firefox, Safari | Deployed on Cloudflare Workers (or `web/` `npm run build`) | Full Sketchbook Studio UI + installable PWA + optional Python background notifier |

> Both Android APKs use different package IDs (`com.techniwhen.studio` and `com.techniwhen.app`), so you can install **both styles side-by-side** and pick whichever look & feature set you like best!

![techniwhen v3.0.0](../../docs/screenshots/v3-ui-preview.png)

### What's New in v3.0.0 Sketchbook Studio
- **16 Themes & 3 UI Styles**:
  - **ערכת Sketchbook (6):** מחברת (`notebook`), צבעי מים (`watercolor`), לוח גיר (`chalkboard`), שרטוט (`blueprint`), לילה צבעוני (`neon`), שחור OLED (`oled`).
  - **ערכות יצירתיות (4):** שקיעה חמה (`sunset`), מאצ'ה בוטני (`matcha`), נייר קראפט (`kraft`), סייבר סינת'ווייב (`cyber`).
  - **קלאסי ו-Catppuccin (6):** Catppuccin Latte / Frappé / Macchiato / Mocha, Light, Dark.
  - **סגנון ממשק:** Switch anytime between **סקצ'בוק** (hand-drawn ink outlines & marker shadows), **נעים** (soft rounded paper), and **נקי** (clean modern minimal).
- **Hand-Drawn Illustrations & Tactile Animations**: Bundled offline Hebrew handwriting fonts (*Playpen Sans Hebrew* & *Gveret Levin*), theme-adaptive SVG illustrations for empty states, gliding paper airplane progress/sync animations, and reduced-motion-safe micro-interactions.
- **Live "Now & Next Lesson" Card**: Real-time countdown, progress bar, break timer, end-of-day badge, and tomorrow's first lesson preview (skipping cancelled lessons).
- **Monthly Exam Calendar + `.ics` Export**: Interactive RTL monthly exam calendar and 1-click `.ics` export for Google Calendar & Apple Calendar (`Asia/Jerusalem` timezone).
- **Personal Homework & Exam Checklists**: Dedicated **משימות** tab + inline checklists inside lesson and exam detail sheets (stored strictly locally on device and cleared by **מחק את כל הנתונים שלי**).
- **Spotlight Quick Search & Notification Center**: Instant search across lessons, teachers, rooms, exams, changes, events, and tasks, plus customizable exam reminder intervals (`7 / 3 / 1 / 0` days before) and in-app notification history.
- **True Android Background Sync**: Both APKs run `JobScheduler` every 30 minutes between `06:00–17:00` plus once at `22:00`, with offline retry and native Android notifications even when closed.

### Installing an APK
1. Download either `techniwhen-v3.0.0-studio.apk` (Sketchbook Studio style) or `techniwhen-v3.0.0.apk` (Classic Sketchbook style) on your Android 8.0+ phone and open it.
2. Allow installs from your browser/files app and grant notification permission when prompted.
3. On devices with aggressive battery optimization (Xiaomi, Samsung, etc.), set battery usage to **Unrestricted** so background updates arrive on schedule.

See the [CHANGELOG](https://github.com/Curium247/techniwhen/blob/main/CHANGELOG.md#300---2026-12-13) for full details.
