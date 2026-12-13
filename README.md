# techniwhen

<div align="center">

![Version](https://img.shields.io/badge/version-3.0.0-blue?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)
![Platform](https://img.shields.io/badge/PWA-Cloudflare%20Workers%20%2B%20React-orange?style=flat-square)
![Android](https://img.shields.io/badge/Android%20APK-v3.0.0-3DDC84?style=flat-square)

**מערכת שעות, שינויים בזמן אמת ולוח מבחנים לטכני חיל האוויר חיפה**  
**Timetable, live schedule changes, and exam calendar PWA for Techni Air Force Haifa**


### ⬇️ הורדה / Download

| אפליקציה / App | גרסה / Version | קישור / Link |
|---|---|---|
| 🌐 **Web app (PWA)** — Chrome, Edge, Firefox, Safari | **v3.0.0 Studio** | Cloudflare Workers · installable from the browser |
| 🎨 **Android APK — Sketchbook Studio Style** (`com.techniwhen.studio`, Android 8.0+) | **v3.0.0-studio** | [**techniwhen-v3.0.0-studio.apk**](https://github.com/Curium247/techniwhen/raw/main/releases/v3.0.0/techniwhen-v3.0.0-studio.apk) · 16 themes, 3 UI styles, Live Now, Calendar + `.ics`, Tasks & Quick Search |
| 🤖 **Android APK — Classic Sketchbook Style** (`com.techniwhen.app`, Android 8.0+) | **v3.0.0** | [**techniwhen-v3.0.0.apk**](https://github.com/Curium247/techniwhen/raw/main/releases/v3.0.0/techniwhen-v3.0.0.apk) · [release notes](releases/v3.0.0/RELEASE_NOTES.md) |

<img src="docs/screenshots/v3-ui-preview.png" alt="techniwhen v3 — hand-drawn UI (notebook, changes, chalkboard and neon-night themes)" width="100%" />

</div>

> **הבהרה / Disclaimer**: זהו פרויקט קוד פתוח עצמאי ולא רשמי שנבנה עבור תלמידים, ואינו משויך לבית הספר או מופעל על ידו.  
> This is an unofficial, independent open-source student project and is not affiliated with or endorsed by the school.

---

## עברית | תקציר

**techniwhen** היא אפליקציית רשת מתקדמת (**PWA**) המותאמת לנייד ולדסקטופ, המציגה בצורה נקייה, מהירה ונוחה את מערכת השעות, ביטולי השיעורים, החלפות המורים, האירועים ולוח המבחנים מפורטל בית הספר (`techni.shahaf.site`).

### מה חדש ב-v3.0.0
- **שני סגנונות לאפליקציית האנדרואיד (APK)** הניתנים להתקנה זה לצד זה, שניהם רצים על אותו מנוע מערכת וכוללים **ריצה ברקע** (`06:00–17:00` כל 30 דקות + `22:00`) והתראות אנדרואיד:
  - **Sketchbook Studio (`techniwhen-v3.0.0-studio.apk` / Web PWA)**: **16 ערכות נושא** (6 Sketchbook + 4 ערכות יצירתיות חדשות: שקיעה, מאצ'ה, נייר קראפט, סייבר + 6 קלאסי/Catppuccin), **3 סגנונות ממשק** (`סקצ'בוק`, `נעים`, `נקי`), איורי SVG מצוירים ביד ואנימציות, כרטיס **"עכשיו והשיעור הבא"** עם ספירה לאחור, **לוח מבחנים חודשי + ייצוא `.ics`** ליומן Google/Apple, **משימות שיעורי בית ורשימות הכנה למבחנים** (מקומי במכשיר), **חיפוש מהיר (`Ctrl+K`)**, **מרכז התראות**, ותזכורות מבחנים מותאמות אישית (`7 / 3 / 1 / 0` ימים לפני).
  - **Classic Sketchbook (`techniwhen-v3.0.0.apk`)**: המהדורה הקלאסית והקלילה עם 6 ערכות Sketchbook.

### יכולות עיקריות
- **ממשק RTL צבעוני בסגנון מצויר ביד** עם 6 ערכות נושא בהירות וכהות.
- **בחירת כיתה (ט'–יב') וסינון אישי**: בחירת רמת יח"ל לכל מקצוע, ומתגים ייעודיים ל`לשון עולים` ול`פיזיקה 5 יח"ל`.
- **מיזוג שיעורים ושינויים רצופים**: שיעורים זהים ושינויים רצופים מתמזגים אוטומטית לכרטיסייה אחת עם טווח שעות מלא.
- **החלפה מלאה של שינויים במערכת**: ביטולים והחלפות מורים מחליפים את כרטיסיית השיעור המקורית במקום, כולל הצגת שם המקצוע בהחלפות והסתרתו בביטולים.
- **לוח מבחנים מסונן ומדויק**: הצגת מבחנים השייכים לכיתה שלך בלבד, הצגת החדר של הכיתה שלך בלבד, ותגית `"לכל הכיתות"` למבחנים כלליים.
- **סנכרון חסכוני בסוללה ועבודה אופליין**: רענון אוטומטי כל 30 דקות בין `06:00–17:00` ובשעה `22:00`, עם מטמון מלא ב-Service Worker וב-`localStorage`.
- **התקנה כאפליקציה (PWA)**: ניתנת להתקנה ב-Chrome, Firefox ו-Safari (iOS / Android / Desktop).
- **פרטיות מלאה**: ללא חשבונות, ללא אנליטיקה וללא איסוף מידע אישי (ראו [PRIVACY.md](PRIVACY.md)).

---

## English | Overview

**techniwhen** is an installable Progressive Web App (**PWA**) backed by a stateless **Cloudflare Worker** that fetches, parses, and serves school timetables, live cancellations/substitutions, events, and exams from `techni.shahaf.site`.

Available as a **web app (PWA)** and as a native **Android app (APK)**. Both are **v3.0.0** and share one schedule engine, so they follow exactly the same rules.

### New in v3.0.0
- **Two side-by-side Android APK styles (`android-apk/`)** — both parse the school site on-device with native **JobScheduler background sync** (every 30 min `06:00–17:00` + `22:00`) and Android notifications:
  - **Sketchbook Studio Edition (`techniwhen-v3.0.0-studio.apk`, `com.techniwhen.studio`, also live on Web PWA)**: **16 themes** (6 Sketchbook + 4 new creative themes *Sunset*, *Matcha*, *Kraft Paper*, *Cyber Synthwave* + 6 Classic/Catppuccin), **3 UI styles** (*Sketchbook*, *Cozy*, *Minimal*), custom hand-drawn SVG illustrations & reduced-motion-safe animations, **Live "Now & Next Lesson"** countdown card, **Monthly Exam Calendar + 1-click `.ics` export**, **Personal Homework & Exam Checklists** (local-only), **Spotlight Quick Search (`Ctrl+K`)**, **Notification Center**, and customizable multi-day exam reminders (`7 / 3 / 1 / 0` days before).
  - **Classic Sketchbook Edition (`techniwhen-v3.0.0.apk`, `com.techniwhen.app`)**: Lightweight hand-drawn edition with the 6 core Sketchbook themes.

### Features
- **Colorful hand-drawn RTL interface** with 6 light and dark themes.
- **Per-Subject Filtering**: Custom יח"ל level picker per subject, `לשון עולים` and `פיזיקה 5 יח"ל` toggles, homeroom-split group teacher filtering, and always-visible school-wide events.
- **Smart Schedule Compression**: Automatically merges consecutive identical lessons and consecutive changes into single cards.
- **In-Place Changes**: Cancellations and substitutions replace the affected lesson directly (showing subject on substitutions, hiding it on cancellations).
- **Strict Class-Only Exams**: Filters out other classes' exams, shows only your class's room row, and marks class-agnostic exams with `"לכל הכיתות"`.
- **Offline-First & Battery-Friendly**: Background sync every 30 minutes (`06:00–17:00` + `22:00`), Service Worker asset caching, and `localStorage` schedule cache.
- **Android App (`v3.0.0`)**: [`android-apk/`](android-apk/) — the web app inside a native shell, with on-device parsing and true background sync. The legacy v1.0.0 Kotlin app is kept in [`app/`](app/).

---

## Screenshots

![techniwhen v3.0.0 — notebook schedule, changes list, chalkboard theme and neon-night exams](docs/screenshots/v3-ui-preview.png)

---

## Architecture

```mermaid
flowchart LR
    U["Student Browser / Installed PWA"] -->|"HTTPS GET /api/classes, /api/schedule"| W["Cloudflare Worker (web/src/worker)"]
    U <-->|"Offline Cache & Preferences"| LS["Service Worker + localStorage"]
    W -->|"Stateless HTML Fetch"| S["techni.shahaf.site"]
    W -->|"Parsed & Normalized JSON"| U
    A["Android App (android-apk)"] -->|"Native HTML fetch"| S
    A -->|"Same parser + schedule engine (WebView)"| E["Shared code: web/src/shared + bundleBuilder"]
    J["JobScheduler background job"] -->|"Headless WebView: bg.html"| E
    W --- E
```

---

## Project Structure

```text
.
├── web/                  # v3.x PWA (React, Vite, TypeScript, Cloudflare Worker)
│   ├── src/
│   │   ├── client/       # UI components, hooks, styles, Service Worker client
│   │   ├── shared/       # Shared types & schedule engine
│   │   ├── worker/       # Cloudflare Worker API, HTML parser & shared bundle builder
│   │   └── background/   # Android background-job entry (bg.html)
│   ├── tests/            # Vitest unit & integration tests
│   ├── .env.example      # Optional build-time creator name (VITE_APP_CREATOR)
│   └── wrangler.jsonc    # Cloudflare Workers configuration
├── android-apk/          # v3.0.0 Android app (Java shell + WebView, background JobScheduler, build.sh)
├── app/                  # Legacy v1.0.0 native Android app (Kotlin / Jetpack Compose)
├── assets/icons/         # App icon assets (light-blue reminder + airplane)
├── docs/                 # API, environment, and subject specifications
│   ├── api_spec.md
│   ├── env_spec.md
│   └── cloudflare_env.md
├── .github/              # CI workflow (Node 22) and issue/PR templates
├── CHANGELOG.md          # Full version history (v1.0.0 – v3.0.0)
├── CONTRIBUTING.md
├── PRIVACY.md
├── SECURITY.md
└── LICENSE               # MIT License
```

---

## Quick Start

### Web PWA (`web/`)

Requires **Node.js 22 LTS** (or `>= 20`) and **npm**:

```bash
cd web
npm ci
npm test          # Run Vitest suite
npm run build     # TypeScript check + Vite production bundle
npm run dev:worker # Local Cloudflare Worker preview
```

Optional environment variable (`web/.env.local`, gitignored):
```env
VITE_APP_CREATOR=Curium
```

### Deploy to Cloudflare Workers

1. Set your Cloudflare credentials via environment variables (or authenticate interactively):
   ```bash
   export CLOUDFLARE_ACCOUNT_ID="<your-cloudflare-account-id>"
   export CLOUDFLARE_API_TOKEN="<your-cloudflare-api-token>"
   ```
   Or run `npx wrangler login` inside `web/`.
2. Deploy:
   ```bash
   cd web
   npm run deploy
   ```

See [docs/cloudflare_env.md](docs/cloudflare_env.md) for full details.

### Android App (`v3.0.0`, `android-apk/`)

Download the ready APK: [**techniwhen-v3.0.0.apk**](https://github.com/Curium247/techniwhen/raw/main/releases/v3.0.0/techniwhen-v3.0.0.apk) ([release notes](releases/v3.0.0/RELEASE_NOTES.md)), or build it yourself without Gradle:

```bash
sudo apt-get install aapt dalvik-exchange zipalign apksigner android-sdk-platform-23
# any API 26+ framework jar for compiling Java, e.g. Robolectric android-all from Maven Central
ANDROID_API_JAR=/path/to/android-all-14-robolectric-10818077.jar ./android-apk/build.sh
```

Output: `android-apk/build/techniwhen-3.0.0.apk`. See [android-apk/README.md](android-apk/README.md).

> **Tip:** on phones with aggressive battery savers (Xiaomi, Samsung and others), set techniwhen's battery usage to **Unrestricted** so background updates arrive on time.

### Legacy Android App (`v1.0.0`)

Requires JDK 17–25 and Android SDK (`compileSdk 37`, `minSdk 26`). Configure `local.properties` (`sdk.dir=...`) and optional signing env vars (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`):

```bash
./gradlew assembleDebug
```

See [docs/env_spec.md](docs/env_spec.md) for toolchain details.

---

## Version History

| Version | Highlights | Details |
|---|---|---|
| **v3.0.0** | New Android APK with background sync + hand-drawn colorful redesign (web & Android) | [CHANGELOG](CHANGELOG.md#300---2026-12-13) |
| **v2.8.0** | Python background notifier, Israeli legal & accessibility compliance | [CHANGELOG](CHANGELOG.md#280---2026-12-02) |
| **v2.6.0** | Background execution: Periodic Sync, Web Worker timer, IndexedDB state | [CHANGELOG](CHANGELOG.md#260---2026-11-30) |
| **v2.5.0** | About page in Settings, privacy & open-source policies, repo docs & CI | [CHANGELOG](CHANGELOG.md#250---2026-11-29) |
| **v2.4.0** | Full in-place replacement for changes, merged consecutive changes | [CHANGELOG](CHANGELOG.md#240) |
| **v2.3.0** | Always-on lesson compression, homeroom-split teacher filter, school-wide events | [CHANGELOG](CHANGELOG.md#230) |
| **v2.2.0** | Class-only exam room row, `"לכל הכיתות"` badge | [CHANGELOG](CHANGELOG.md#220) |
| **v2.1.0** | Strict class-only exams filter, compression fixes | [CHANGELOG](CHANGELOG.md#210) |
| **v2.0.0** | Full PWA rewrite on Cloudflare Workers (`web/`) | [CHANGELOG](CHANGELOG.md#200) |
| **v1.0.0** | Initial native Android app in Kotlin & Jetpack Compose (`app/`) | [CHANGELOG](CHANGELOG.md#100) |

---

## Privacy, Security & Credits

- **Privacy**: [PRIVACY.md](PRIVACY.md) — zero tracking, zero ads, local-only storage.
- **Security**: [SECURITY.md](SECURITY.md) — vulnerability reporting guidelines.
- **Contributing**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **License**: [MIT](LICENSE) © 2026 **Curium**
- **Open-Source Stack**: React, Vite, TypeScript, Vitest, Lucide Icons, Cloudflare Workers, Android WebView; fonts *Playpen Sans Hebrew* and *Gveret Levin* (SIL Open Font License).
