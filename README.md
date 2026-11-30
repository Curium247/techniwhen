# techniwhen

<div align="center">

![Version](https://img.shields.io/badge/version-2.5.0-blue?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green?style=flat-square)
![Platform](https://img.shields.io/badge/PWA-Cloudflare%20Workers%20%2B%20React-orange?style=flat-square)
![Android](https://img.shields.io/badge/Legacy%20Android-Kotlin%20%2B%20Compose-3DDC84?style=flat-square)

**מערכת שעות, שינויים בזמן אמת ולוח מבחנים לטכני חיל האוויר חיפה**  
**Timetable, live schedule changes, and exam calendar PWA for Techni Air Force Haifa**

</div>

> **הבהרה / Disclaimer**: זהו פרויקט קוד פתוח עצמאי ולא רשמי שנבנה עבור תלמידים, ואינו משויך לבית הספר או מופעל על ידו.  
> This is an unofficial, independent open-source student project and is not affiliated with or endorsed by the school.

---

## עברית | תקציר

**techniwhen** היא אפליקציית רשת מתקדמת (**PWA**) המותאמת לנייד ולדסקטופ, המציגה בצורה נקייה, מהירה ונוחה את מערכת השעות, ביטולי השיעורים, החלפות המורים, האירועים ולוח המבחנים מפורטל בית הספר (`techni.shahaf.site`).

### יכולות עיקריות (v2.5.0)
- **ממשק RTL נקי בסגנון GNOME / iOS** עם תמיכה בערכת נושא בהירה, כהה וערכות Catppuccin.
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

### Features
- **Clean RTL Interface**: GNOME / iOS-inspired layout with light, dark, and Catppuccin themes.
- **Per-Subject Filtering**: Custom יח"ל level picker per subject, `לשון עולים` and `פיזיקה 5 יח"ל` toggles, homeroom-split group teacher filtering, and always-visible school-wide events.
- **Smart Schedule Compression**: Automatically merges consecutive identical lessons and consecutive changes into single cards.
- **In-Place Changes**: Cancellations and substitutions replace the affected lesson directly (showing subject on substitutions, hiding it on cancellations).
- **Strict Class-Only Exams**: Filters out other classes' exams, shows only your class's room row, and marks class-agnostic exams with `"לכל הכיתות"`.
- **Offline-First & Battery-Friendly**: Background sync every 30 minutes (`06:00–17:00` + `22:00`), Service Worker asset caching, and `localStorage` schedule cache.
- **Legacy Android App (`v1.0.0`)**: Native Kotlin + Jetpack Compose implementation preserved in [`app/`](app/).

---

## Screenshots

> *Screenshots coming soon — add captures under `docs/screenshots/` for mobile daily view, weekly grid, exams list, and Settings → About.*

---

## Architecture

```mermaid
flowchart LR
    U["Student Browser / Installed PWA"] -->|"HTTPS GET /api/classes, /api/schedule"| W["Cloudflare Worker (web/src/worker)"]
    U <-->|"Offline Cache & Preferences"| LS["Service Worker + localStorage"]
    W -->|"Stateless HTML Fetch"| S["techni.shahaf.site"]
    W -->|"Parsed & Normalized JSON"| U
```

---

## Project Structure

```text
.
├── web/                  # v2.x PWA (React, Vite, TypeScript, Cloudflare Worker)
│   ├── src/
│   │   ├── client/       # UI components, hooks, styles, Service Worker client
│   │   ├── shared/       # Shared types & schedule engine
│   │   └── worker/       # Cloudflare Worker API & HTML parser
│   ├── tests/            # Vitest unit & integration tests
│   ├── .env.example      # Optional build-time creator name (VITE_APP_CREATOR)
│   └── wrangler.jsonc    # Cloudflare Workers configuration
├── app/                  # Legacy v1.0.0 native Android app (Kotlin / Jetpack Compose)
├── assets/icons/         # App icon assets (light-blue reminder + airplane)
├── docs/                 # API, environment, and subject specifications
│   ├── api_spec.md
│   ├── env_spec.md
│   └── cloudflare_env.md
├── .github/              # CI workflow (Node 22) and issue/PR templates
├── CHANGELOG.md          # Full version history (v1.0.0 – v2.5.0)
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
- **Open-Source Stack**: React, Vite, TypeScript, Vitest, Lucide Icons, Catppuccin, Cloudflare Workers.
