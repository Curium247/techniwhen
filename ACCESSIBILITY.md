# הצהרת נגישות / Accessibility Statement

**עודכן לאחרונה / Last Updated:** `2026-12-02` (`02.12.2026`)  
**מפעיל הפרויקט / Maintainer:** Curium (פרויקט קוד פתוח עצמאי ולא מסחרי)  
**דיווח על בעיות נגישות / Accessibility Feedback:** [GitHub Issues](https://github.com/Curium247/techniwhen/issues)

---

## עברית (תקנות נגישות השירות / ת"י 5568 / WCAG 2.1 AA)

אנו מאמינים שלכל תלמיד ותלמידה מגיעה גישה שוויונית, נוחה ועצמאית למערכת השעות וללוח המבחנים. אפליקציית **techniwhen** תוכננה ונבנתה תוך שאיפה לעמידה בהנחיות **תקן ישראלי ת"י 5568** ובהנחיות הנגישות הבינלאומיות **WCAG 2.1 ברמה AA**, ברוח **חוק שוויון זכויות לאנשים עם מוגבלות, תשנ"ח-1998** ו**תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), תשע"ג-2013**.

### 1. התאמות הנגישות שיושמו באפליקציה
- **תמיכה מלאה בעברית וכיווניות RTL**: מבנה HTML סמנטי (`lang="he"`, `dir="rtl"`), אזורי עמוד ברורים (`<header>`, `<nav>`, `<main>`, `<section>`) והיררכיית כותרות תקנית לקוראי מסך.
- **קישור "דלג לתוכן הראשי" (Skip to Content)**: מאפשר למשתמשי מקלדת וקוראי מסך לדלג ישירות מעל סרגל הניווט אל מערכת השעות.
- **ניווט מלא במקלדת ומחוון מיקוד ברור**: ניתן לתפעל את כל הכפתורים, הכרטיסיות, המסננים והתפריטים באמצעות מקשי `Tab`, `Shift+Tab`, `Enter` ו-`Space`, עם מסגרות מיקוד (`:focus-visible`) ברורות ונראות היטב.
- **סגירת חלונות באמצעות מקש `Escape`**: כל חלון קופץ, גיליון הגדרות או דיאלוג נסגר בצורה מסודרת בלחיצה על `Escape`.
- **תמיכה בקוראי מסך (ARIA)**: שימוש בתגיות ARIA תקניות (`role="dialog"`, `aria-modal`, `aria-expanded`, `aria-label`, `aria-current`) ובאזורי עדכון חיים (`aria-live`) להקראת הודעות סטטוס ושינויים.
- **כיבוד העדפת הפחתת תנועה (`prefers-reduced-motion`)**: צמצום או ביטול אוטומטי של אנימציות ומעברים עבור משתמשים שהגדירו הפחתת תנועה במערכת ההפעלה.
- **ערכות נושא בעלות ניגודיות גבוהה**: מצב **שחור OLED** בעל ניגודיות גבוהה ומצב **בהיר (White)** נקי וקריא.
- **מתג "טקסט מוגדל" מובנה באפליקציה**: מאפשר הגדלה מיידית של גודל הגופנים מתוך מסך ההגדרות, בנוסף לתמיכה מלאה בזום דפדפן עד 200% ללא שבירת הפריסה.

### 2. מעמד הפרויקט ומגבלות ידועות
- **פרויקט סטודנטיאלי עצמאי ולא מסחרי**: **techniwhen** הוא פרויקט קוד פתוח התנדבותי שמתוחזק על ידי **Curium** ואינו גוף מסחרי או מוסד ציבורי. גם כאשר חלים פטורים סטטוטוריים על מיזמים פרטיים לא-מסחריים, אנו מחויבים לשיפור מתמיד של הנגישות לטובת כלל התלמידים.
- **נתוני צד שלישי**: תוכן טקסטואלי גולמי הנשלף ישירות מפורטל `techni.shahaf.site` (כגון הערות מורים או שמות מקצועות מקוצרים) נמצא בשליטת אתר המקור בלבד.

### 3. יצירת קשר ודיווח על תקלות נגישות
אם נתקלת בקושי, חסם נגישות או הצעה לשיפור — נשמח לשמוע ולתקן בהקדם!  
ניתן לדווח דרך עמוד הפניות של הפרויקט ב-GitHub:
- **קישור ישיר לדיווח**: `https://github.com/Curium247/techniwhen/issues`
- **מומלץ לציין בפנייה**: תיאור הבעיה, המסך/הרכיב שבו היא הופיעה, הדפדפן ומערכת ההפעלה, וטכנולוגיה מסייעת (כגון NVDA, VoiceOver או TalkBack) אם נעשה בה שימוש.

---

## English (Israeli Standard IS 5568 / WCAG 2.1 Level AA)

We believe every student deserves equal, independent, and comfortable access to their timetable and exam schedule. **techniwhen** is designed to align with **Israeli Standard 5568 (ת"י 5568)** and **WCAG 2.1 Level AA**, in the spirit of Israel's **Equal Rights for Persons with Disabilities Law (1998)** and **Service Accessibility Regulations (2013)**.

### 1. Implemented Accessibility Features
- **Full RTL Hebrew Semantic HTML**: Proper `lang="he"` and `dir="rtl"` document semantics, clear landmark regions (`<header>`, `<nav>`, `<main>`, `<section>`), and logical heading hierarchy.
- **Skip-to-Content Link**: Allows keyboard and screen-reader users to jump directly past navigation to the main schedule content.
- **Full Keyboard Navigation & Visible Focus**: All controls, tabs, filters, and sheets are keyboard-operable (`Tab`, `Shift+Tab`, `Enter`, `Space`) with clearly visible `:focus-visible` outlines.
- **`Escape` Dialog Closing**: All dialogs, modals, and bottom sheets close cleanly via the `Escape` key.
- **ARIA Roles & Live Regions**: Semantic ARIA attributes (`role="dialog"`, `aria-modal`, `aria-expanded`, `aria-label`, `aria-current`) and `aria-live` regions for screen-reader announcements.
- **`prefers-reduced-motion` Support**: Automatically minimizes or disables animations and transitions when reduced motion is enabled in OS settings.
- **High-Contrast Themes**: Both OLED Black (high-contrast dark theme) and White (high-contrast light theme) optimized for readability.
- **In-App Large Text Toggle**: Built-in typography scaling toggle in Settings, alongside browser zoom support up to 200% without layout breakage.

### 2. Project Status & Known Limitations
- **Independent Non-Commercial Student Project**: **techniwhen** is a volunteer open-source project maintained by **Curium**, not a commercial entity or official public institution. Despite non-commercial status, we strive to maintain WCAG 2.1 AA / IS 5568 accessibility standards.
- **Upstream Content**: Raw strings fetched directly from `techni.shahaf.site` (such as teacher notes or abbreviated course labels) are controlled by the upstream portal.

### 3. Accessibility Feedback
If you encounter any accessibility barrier or have a suggestion for improvement, please open an issue at:  
`https://github.com/Curium247/techniwhen/issues`  
Include the affected view, browser/OS, and assistive technology (if applicable) so we can resolve it promptly.
