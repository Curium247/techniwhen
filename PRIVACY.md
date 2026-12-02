# מדיניות פרטיות / Privacy Policy

**עודכן לאחרונה / Last Updated:** `2026-12-02` (`02.12.2026`)  
**מפעיל הפרויקט / Maintainer:** Curium (פרויקט קוד פתוח עצמאי ולא מסחרי)  
**יצירת קשר / Contact:** [GitHub Issues](https://github.com/Curium247/techniwhen/issues)

---

## עברית (בהתאם לחוק הגנת הפרטיות, תשמ"א-1981 ותיקון 13, אוגוסט 2025)

אפליקציית **techniwhen** נבנתה בגישת "פרטיות תחילה" (Privacy by Design) ובמזעור מידע מרבי, בהתאם ל**חוק הגנת הפרטיות, תשמ"א-1981** ול**תיקון 13 לחוק (אוגוסט 2025)**, לרבות חובת ההודעה לפי **סעיף 11 לחוק**.

### 1. הודעה לפי סעיף 11 לחוק הגנת הפרטיות — מסירת מידע מרצון חופשי
- **אין כל חובה חוקית למסור מידע**: השימוש באפליקציה והפעלת התראות הרקע הם **100% מרצון חופשי (Opt-In)**.
- **השלכות אי-מסירת מידע**: מערכת השעות, לוח השינויים ולוח המבחנים עובדים במלואם **ללא הפעלת התראות Push** וללא שמירת מידע כלשהו בשרת. מי שבוחר שלא להפעיל התראות פשוט לא יקבל התראות רקע אוטומטיות על שינויים ומבחנים.
- **מטרת העיבוד**: המידע המעובד משמש אך ורק להצגת מערכת השעות המסוננת של המשתמש, ובמידה שהופעלו התראות רקע — לזיהוי שינויים במערכת ולשליחת התראות Push/שולחן עבודה שביקש המשתמש.

### 2. מה נשמר מקומית במכשיר שלך בלבד
בשימוש רגיל באפליקציה, כל ההגדרות והנתונים נשמרים **אך ורק מקומית במכשיר שלך**:
- **`localStorage`**: מזהה הכיתה שנבחרה, העדפות סינון מקצועות ויחידות לימוד (`יח"ל`, לשון עולים, פיזיקה 5 יח"ל, מקצועות מוסתרים), ערכת נושא (כהה OLED / בהירה), מצב טקסט מוגדל, מצב מתגי התראות, ומזהה לקוח אנונימי ואקראי (`clientId`) שנוצר מקומית במכשיר.
- **`IndexedDB`**: מטמון מקומי של מערכת השעות, שינויי היום והמבחנים לצורך תצוגה מהירה, עבודה אופליין והשוואת שינויים.
- **`Service Worker Cache`**: קבצי הממשק של האפליקציה (PWA) לטעינה מהירה וזמינות ללא חיבור רשת.

### 3. מה נשמר רק אם הפעלת התראות רקע (Push) מרצונך
אם בחרת במפורש להפעיל התראות רקע, שירות ההתראות (Python Background Notifier) שומר במסד נתונים (`SQLite`) אך ורק את הפרטים הטכניים המינימליים הנדרשים לשליחת ההתראה:
- **מזהה לקוח אנונימי ואקראי (`clientId`)** — אינו מקושר לזהות אישית כלשהי.
- **פרטי מנוי Web Push** — כתובת ה-`endpoint` ומפתחות ההצפנה (`p256dh`, `auth`) שהדפדפן מנפיק לצורך משלוח התראה מוצפנת.
- **מזהה הכיתה שנבחרה (`cls_id`) והעדפות הסינון** (`יח"ל`, מקצועות מוסתרים, מתגי התראות) — כדי לשלוח רק התראות שרלוונטיות למערכת שלך.
- **מזהי שינויים/מבחנים שכבר דווחו** — כדי למנוע התראות כפולות.

### 4. מה אנחנו לעולם לא אוספים
- **ללא מידע מזהה אישית (Zero PII)**: אין שמירת שם, כתובת דוא"ל, מספר טלפון, מספר תעודת זהות, או פרטי תלמיד.
- **ללא חשבונות משתמש וללא התחברות**.
- **ללא מעקב, ללא אנליטיקה וללא פרסומות**: אין קובצי עוגיות פרסומיים, אין פיקסלים של מעקב, אין Google Analytics ואין מכירה או שיתוף מידע עם גורמים מסחריים.
- **ללא תיעוד כתובות IP**: האפליקציה אינה שומרת לוגים של כתובות IP או היסטוריית גלישה של משתמשים.

### 5. ספקי תשתית ומעבירי תקשורת (צדדים שלישיים)
האפליקציה אינה מעבירה מידע אישי לצדדים שלישיים לצורכי שיווק או מחקר, אך עושה שימוש בשני צינורות טכניים בלבד:
- **Cloudflare Workers (שרת תיווך חסר מצב / Stateless Proxy)**: שולף בזמן אמת דפי מערכת ציבוריים מפורטל `techni.shahaf.site`, מנתח אותם ומחזיר JSON לדפדפן. האפליקציה אינה שומרת היסטוריית בקשות או כתובות IP.
- **שירותי Push של הדפדפן (Google FCM / Mozilla Autopush / Apple APNs)**: משמשים אך ורק כערוץ העברה מוצפן (תקן RFC 8291 / VAPID) למסירת ההתראות למכשיר, ורק אם בחרת להפעיל התראות.

### 6. שמירת מידע ומחיקה אוטומטית
- **נתונים מקומיים**: נשמרים במכשירך עד למחיקתם על ידך או ניקוי נתוני הדפדפן.
- **ניקוי אוטומטי של מנויי Push**: כל מנוי שנדחה על ידי שירות ה-Push של הדפדפן עם קוד `404` או `410` (מנוי שפג תוקפו או בוטל) **נמחק אוטומטית** ממסד הנתונים. יומן ההתראות המקומי מוגבל לחלון מתגלגל של עד 200 רשומות ונמחק מיידית בעת מחיקת נתוני הלקוח.

### 7. פרטיות קטינים ותלמידים (כיתות ט'–יב')
האפליקציה מיועדת לתלמידי תיכון (כיתות ט'–יב'), לרבות קטינים מתחת לגיל 18. משום שהאפליקציה **אינה אוספת שום פרט מזהה אישית**, אינה כוללת חשבונות משתמש, פרסומות או כלי מעקב, תלמידים יכולים לצפות במערכת השעות בבטחה וללא חשיפת מידע אישי. הורים, אפוטרופוסים ותלמידים יכולים לצפות בהגדרות המקומיות או למחוק את כל הנתונים בלחיצה אחת בכל עת.

### 8. זכויות המשתמש: עיון, תיקון ומחיקה מיידית (סעיפים 13–14 ותיקון 13)
על פי חוק הגנת הפרטיות, עומדות לך הזכויות הבאות:
- **זכות עיון ותיקון**: כל העדפות הכיתה והסינון גלויות וניתנות לעריכה מיידית בכל עת מתוך מסך ההגדרות באפליקציה.
- **זכות מחיקה מיידית ("מחק את כל הנתונים שלי")**: באפשרותך למחוק את **כל** הנתונים שלך בלחיצת כפתור מתוך מסך **אודות ← מדיניות פרטיות ← "מחק את כל הנתונים שלי"**. פעולה זו:
  1. שולחת בקשת מחיקה לשרת ההתראות (`POST /api/push/delete-data`) שמוחקת לצמיתות את מנויי ה-Push, מצב הסנכרון (`app_state`) ויומני ההתראות המשויכים ל-`clientId` או ל-`endpoint` שלך ממסד הנתונים (`SQLite`).
  2. מבטלת את מנוי ה-Push בדפדפן.
  3. מוחקת את כל המידע מ-`localStorage`, `IndexedDB` ומטמון ה-`Service Worker` במכשירך.
- **פניות נוספות**: בכל שאלה, בקשת עיון, תיקון או מחיקה ניתן לפתוח פנייה בעמוד הפרויקט ב-GitHub:  
  `https://github.com/Curium247/techniwhen/issues`

---

## English (Israeli Privacy Protection Law, 5741-1981 & Amendment 13, August 2025)

**techniwhen** is built with Privacy by Design and strict data minimization, in compliance with Israel's **Privacy Protection Law, 5741-1981** and **Amendment 13 (August 2025)**, including the mandatory notice under **Section 11**.

### 1. Section 11 Notice — Voluntary Provision & Purpose
- **100% Voluntary (No Legal Obligation)**: Providing any preference or enabling background notifications is strictly voluntary (`Opt-In`).
- **Consequences of Not Providing Data**: The full timetable, daily schedule changes, and exam calendar work completely **without** enabling Push notifications or sending any settings to a backend service. If you do not opt in, you simply will not receive background push alerts.
- **Purpose of Processing**: Data is processed solely to display your filtered class schedule and, if you explicitly opt in, to detect schedule changes / upcoming exams and deliver the notifications you requested.

### 2. Local-Only On-Device Storage
During normal use, all settings and cached data remain **exclusively on your device**:
- **`localStorage`**: Selected class ID, subject / unit-level (`יח"ל`) filters, theme preference (OLED Black / White), Large Text accessibility setting, notification toggles, and a randomly generated anonymous `clientId`.
- **`IndexedDB`**: Offline cache of timetable, daily changes, and exam data for fast rendering and diffing.
- **`Service Worker Cache`**: Static PWA assets for offline availability.

### 3. Voluntary Opt-In Background Push Notifications
Only if you explicitly enable background notifications, the optional Python background notifier stores the minimum technical fields in `SQLite` required to deliver alerts:
- Random anonymous `clientId` (not linked to any real-world identity).
- Web Push subscription `endpoint` and browser-generated encryption keys (`p256dh`, `auth`).
- Selected class ID (`cls_id`) and subject / `יח"ל` filter preferences so only relevant alerts are sent.
- IDs of already-notified schedule changes and exams to prevent duplicate notifications.

### 4. What We Never Collect
- **Zero PII**: No name, no email address, no phone number, no national ID number, and no student records.
- **No user accounts or login**.
- **No analytics, no tracking pixels, no advertising cookies, and no sale or sharing of data**.
- **No IP logging**: techniwhen does not log or persist user IP addresses or browsing history.

### 5. Third-Party Technical Conduits
- **Cloudflare Workers (Stateless Proxy)**: Fetches publicly accessible timetable HTML from `techni.shahaf.site` on demand and returns structured JSON. No user queries or IPs are stored by techniwhen.
- **Browser Push Services (Google FCM / Mozilla Autopush / Apple APNs)**: Used solely as an encrypted transport relay (RFC 8291 / VAPID) for Web Push delivery when you explicitly opt in.

### 6. Data Retention & Auto-Pruning
- Local device data remains on your device until you clear it.
- Expired or revoked push subscriptions returning HTTP `404` or `410` are **automatically pruned** from SQLite. Local notification logs are capped to a rolling 200-entry window and immediately erased upon client data deletion.

### 7. Minors' Privacy (High-School Students, Grades 9–12 / `ט'`–`יב'`)
**techniwhen** is built for high-school students (`ט'`–`יב'`), including minors under 18. Because **zero personally identifiable information (PII)** is collected, no accounts exist, and no ads or tracking are present, students can use the app safely without exposing personal data. Parents, guardians, and students may inspect or erase all stored data at any time.

### 8. Your Rights: Access, Correction & Instant Deletion
Under the Israeli Privacy Protection Law (Sections 13–14 & Amendment 13), you have the right to access, correct, and delete your data:
- **Access & Correction**: All class and subject preferences can be viewed and edited immediately inside the app's Settings sheet.
- **Instant Right-to-Deletion ("מחק את כל הנתונים שלי")**: Open **About → Privacy Policy → "מחק את כל הנתונים שלי"** ("Delete all my data") to immediately:
  1. Call `POST /api/push/delete-data` on the notifier backend to permanently erase all SQLite `subscriptions`, `app_state`, and `notification_log` rows matching your `clientId` and/or `endpoint`.
  2. Unsubscribe Web Push in your browser.
  3. Clear `localStorage`, `IndexedDB`, and `Service Worker` caches on your device.
- **Inquiries**: Open an issue at `https://github.com/Curium247/techniwhen/issues`.
