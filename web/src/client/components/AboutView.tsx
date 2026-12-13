import React, { useState } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  CodeIcon,
  GitHubIcon,
  InfoIcon,
  ShieldIcon,
  UserIcon,
} from "./Icons";
import { DoodleSticker } from "./SketchIllustrations";

const APP_CREATOR = import.meta.env.VITE_APP_CREATOR || "Curium";

const OPEN_SOURCE_STACK = [
  "React",
  "Vite",
  "Playpen Sans Hebrew",
  "Gveret Levin",
  "Catppuccin",
  "Cloudflare Workers",
];

interface AboutViewProps {
  onDeleteAllData?: () => Promise<void>;
  isDeletingData?: boolean;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onDeleteAllData,
  isDeletingData = false,
}) => {
  const [privacyOpen, setPrivacyOpen] = useState(true);
  const [termsOpen, setTermsOpen] = useState(false);
  const [accessibilityOpen, setAccessibilityOpen] = useState(false);
  const [openSourceOpen, setOpenSourceOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleConfirmDelete = async () => {
    if (!onDeleteAllData) return;
    await onDeleteAllData();
    setConfirmDelete(false);
  };

  return (
    <div className="about-view">
      {/* App Identity Hero Card */}
      <div className="about-hero-card sk-tape sk-card--double">
        <span className="live-now-sticker sk-float" aria-hidden="true">
          <DoodleSticker kind="star" size={24} />
        </span>
        <img
          src="/icons/icon-192.png"
          alt="סמל אפליקציית techniwhen"
          className="about-app-icon"
          width={74}
          height={74}
        />
        <div className="about-app-heading" dir="ltr">
          <h3 className="about-app-name">
            <span className="sk-highlight">techniwhen</span>
          </h3>
          <span className="about-version-pill tabular-nums">v3.0 Sketchbook</span>
        </div>
        <p className="about-app-tagline">
          מערכת שעות, שינויים ולוח מבחנים לטכני חיל האוויר חיפה
        </p>
      </div>

      {/* Creator & Project Links */}
      <div className="settings-group">
        <div className="settings-group-title">פיתוח ופרויקט</div>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-leading">
              <span className="settings-row-icon accent">
                <UserIcon size={16} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">
                  <span className="about-ltr-inline" dir="ltr">
                    {APP_CREATOR}
                  </span>
                </span>
                <span className="settings-row-sub">יוצר האפליקציה</span>
              </div>
            </div>
          </div>

          <a
            href="https://github.com/Curium247/techniwhen"
            target="_blank"
            rel="noopener noreferrer"
            className="settings-row settings-nav-row about-link-row"
          >
            <div className="settings-row-leading">
              <span className="settings-row-icon neutral">
                <GitHubIcon size={17} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">
                  <span className="about-ltr-inline" dir="ltr">
                    GitHub
                  </span>
                </span>
                <span className="settings-row-sub">
                  <span className="about-ltr-inline" dir="ltr">
                    Curium247/techniwhen
                  </span>{" "}
                  — קוד המקור והגרסאות
                </span>
              </div>
            </div>
            <span className="settings-row-chevron" aria-hidden="true">
              <ChevronLeftIcon size={16} />
            </span>
          </a>
        </div>
      </div>

      {/* Privacy Policy (Israeli Privacy Protection Law + Amendment 13) */}
      <div className="settings-group">
        <div className="settings-group-title">פרטיות, משפטי ונגישות</div>
        <div className="settings-card">
          <button
            type="button"
            className="settings-row about-accordion-trigger"
            aria-expanded={privacyOpen}
            onClick={() => setPrivacyOpen((prev) => !prev)}
          >
            <div className="settings-row-leading">
              <span className="settings-row-icon sub">
                <ShieldIcon size={16} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">מדיניות פרטיות</span>
                <span className="settings-row-sub">
                  חוק הגנת הפרטיות (תשמ&quot;א-1981 ותיקון 13) • ללא מעקב או פרסומות
                </span>
              </div>
            </div>
            <span
              className={`about-accordion-chevron ${privacyOpen ? "open" : ""}`}
              aria-hidden="true"
            >
              <ChevronDownIcon size={16} />
            </span>
          </button>

          {privacyOpen && (
            <div className="about-policy-body">
              <ul className="about-policy-list">
                <li>
                  <strong>אחסון מקומי במכשיר:</strong> בחירת הכיתה, העדפות
                  מקצועות ויח&quot;ל, ערכת הנושא, הגדרת טקסט מוגדל ומטמון המערכת
                  לעבודה אופליין נשמרים מקומית במכשיר שלך (
                  <code className="about-inline-code" dir="ltr">
                    localStorage
                  </code>
                  ,{" "}
                  <code className="about-inline-code" dir="ltr">
                    IndexedDB
                  </code>{" "}
                  ומטמון ה-
                  <code className="about-inline-code" dir="ltr">
                    Service Worker
                  </code>
                  ).
                </li>
                <li>
                  <strong>התראות רקע (בהסכמה מפורשת בלבד — Opt-in):</strong> אם
                  בחרת להפעיל התראות ואישרת הרשאת דפדפן, נשמרים לצורך משלוח
                  התראות בלבד מזהה מכשיר אקראי אנונימי (
                  <code className="about-inline-code" dir="ltr">
                    clientId
                  </code>
                  ), כתובת ומפתחות הצפנה של מנוי ה-
                  <span className="about-ltr-inline" dir="ltr">
                    Web Push
                  </span>
                  , מספר הכיתה שנבחרה והגדרות סינון מקצועות/יח&quot;ל.{" "}
                  <strong>אפס מידע מזהה אישית (PII):</strong> אין שם, דוא&quot;ל,
                  טלפון, ת.ז., חשבונות משתמש, פרסומות או כלי אנליטיקה.
                </li>
                <li>
                  <strong>מסירת מידע מרצון (סעיף 11 לחוק הגנת הפרטיות):</strong>{" "}
                  מסירת ההעדפות והפעלת ההתראות הן וולונטריות ב-100%. ניתן לצפות
                  במערכת השעות, בשינויים ובמבחנים באופן מלא גם ללא הפעלת התראות.
                </li>
                <li>
                  <strong>תקשורת ושירותי צד שלישי:</strong> נתוני המערכת
                  הציבוריים נשלפים מפורטל בית הספר (
                  <code className="about-inline-code" dir="ltr">
                    techni.shahaf.site
                  </code>
                  ) דרך{" "}
                  <span className="about-ltr-inline" dir="ltr">
                    Cloudflare Workers
                  </span>
                  . הודעות Push מוצפנות מועברות דרך שרתי ההתראות של הדפדפן (FCM /
                  Autopush / APNs) לצורך מסירה בלבד.
                </li>
                <li>
                  <strong>שמירה וניקוי אוטומטי:</strong> מנויי Push שפג תוקפם (
                  <code className="about-inline-code" dir="ltr">
                    404/410
                  </code>
                  ) מוסרים אוטומטית. הנתונים נשמרים רק כל עוד בחרת להשתמש בשירות.
                </li>
                <li>
                  <strong>הגנת קטינים:</strong> האפליקציה מותאמת לתלמידי כיתות
                  ט&apos;–יב&apos; ואינה אוספת או משתפת מידע אישי מזהה כלשהו.
                </li>
                <li>
                  <strong>זכויות עיון, תיקון ומחיקה מיידית (תיקון 13):</strong>{" "}
                  ניתן לעיין ולעדכן כל הגדרה באפליקציה, למחוק מיידית את כל
                  הנתונים המקומיים ונתוני ההתראות בלחיצה למטה, או לפנות דרך{" "}
                  <a
                    href="https://github.com/Curium247/techniwhen/issues"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="about-inline-link"
                    dir="ltr"
                  >
                    GitHub Issues
                  </a>
                  .
                </li>
              </ul>

              {onDeleteAllData && (
                <div className="about-delete-wrap">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      className="action-btn danger full"
                      onClick={() => setConfirmDelete(true)}
                      disabled={isDeletingData}
                    >
                      מחק את כל הנתונים שלי
                    </button>
                  ) : (
                    <div className="delete-confirm-box" role="alert">
                      <span className="delete-confirm-text">
                        למחוק את כל ההעדפות המקומיות, המטמון ורישום ההתראות ברקע?
                      </span>
                      <div className="delete-confirm-actions">
                        <button
                          type="button"
                          className="action-btn danger-solid"
                          onClick={() => void handleConfirmDelete()}
                          disabled={isDeletingData}
                        >
                          {isDeletingData ? "מוחק..." : "אישור מחיקה"}
                        </button>
                        <button
                          type="button"
                          className="action-btn"
                          onClick={() => setConfirmDelete(false)}
                          disabled={isDeletingData}
                        >
                          ביטול
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Terms of Use & Non-Affiliation + Anti-Spam */}
          <button
            type="button"
            className="settings-row about-accordion-trigger about-accordion-divider"
            aria-expanded={termsOpen}
            onClick={() => setTermsOpen((prev) => !prev)}
          >
            <div className="settings-row-leading">
              <span className="settings-row-icon warn">
                <InfoIcon size={16} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">תנאי שימוש וכתב ויתור</span>
                <span className="settings-row-sub">
                  פרויקט תלמידים בלתי רשמי • חוק הספאם • חוק זכות יוצרים
                </span>
              </div>
            </div>
            <span
              className={`about-accordion-chevron ${termsOpen ? "open" : ""}`}
              aria-hidden="true"
            >
              <ChevronDownIcon size={16} />
            </span>
          </button>

          {termsOpen && (
            <div className="about-policy-body">
              <ul className="about-policy-list">
                <li>
                  <strong>פרויקט תלמידים בלתי רשמי (אי-שיוך):</strong>{" "}
                  <span className="about-ltr-inline" dir="ltr">
                    techniwhen
                  </span>{" "}
                  הוא פרויקט קוד פתוח עצמאי שנוצר על-ידי{" "}
                  <span className="about-ltr-inline" dir="ltr">
                    {APP_CREATOR}
                  </span>{" "}
                  ואינו קשור, מופעל או מאושר על-ידי המכללה הטכנולוגית של חיל
                  האוויר חיפה, צה&quot;ל / חיל האוויר, או מערכת שחף (
                  <code className="about-inline-code" dir="ltr">
                    techni.shahaf.site
                  </code>
                  ).
                </li>
                <li>
                  <strong>כתב ויתור (&quot;כמות שהוא&quot; / AS IS):</strong>{" "}
                  הנתונים מוצגים כפי שנשלפו מהפורטל הציבורי ללא התחייבות לדיוק
                  מלא, זמינות רציפה או מסירה מיידית של התראות. יש לוודא מועדי
                  מבחנים ושינויים חשובים מול הודעות בית הספר הרשמיות.
                </li>
                <li>
                  <strong>
                    התראות לא-מסחריות (חוק התקשורת — תיקון 40, &quot;חוק
                    הספאם&quot;):
                  </strong>{" "}
                  ההתראות נועדו אך ורק לעדכוני לימודים ושינויי מערכת ללא כל תוכן
                  פרסומי או מסחרי, מופעלות בהסכמה מפורשת בלבד (Opt-in), וניתנות
                  לכיבוי מיידי בכל עת.
                </li>
                <li>
                  <strong>
                    זכויות יוצרים (חוק זכות יוצרים, תשס&quot;ח-2007):
                  </strong>{" "}
                  קוד המקור מופץ ברישיון קוד פתוח{" "}
                  <span className="about-ltr-inline" dir="ltr">
                    MIT
                  </span>
                  ; זכויות המידע הציבורי של מערכת השעות שייכות לבעליהן.
                </li>
              </ul>
            </div>
          )}

          {/* Accessibility Statement (IS 5568 / WCAG 2.1 AA) */}
          <button
            type="button"
            className="settings-row about-accordion-trigger about-accordion-divider"
            aria-expanded={accessibilityOpen}
            onClick={() => setAccessibilityOpen((prev) => !prev)}
          >
            <div className="settings-row-leading">
              <span className="settings-row-icon accent">
                <InfoIcon size={16} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">הצהרת נגישות</span>
                <span className="settings-row-sub">
                  ת&quot;י 5568 / WCAG 2.1 AA • עודכן ב-02.12.2026
                </span>
              </div>
            </div>
            <span
              className={`about-accordion-chevron ${
                accessibilityOpen ? "open" : ""
              }`}
              aria-hidden="true"
            >
              <ChevronDownIcon size={16} />
            </span>
          </button>

          {accessibilityOpen && (
            <div className="about-policy-body">
              <p className="about-policy-paragraph">
                <strong className="about-ltr-inline" dir="ltr">
                  techniwhen
                </strong>{" "}
                שואפת לספק חוויית שימוש נגישה לכלל התלמידים בהתאם לעקרונות התקן
                הישראלי <strong>ת&quot;י 5568</strong> והנחיות{" "}
                <strong className="about-ltr-inline" dir="ltr">
                  WCAG 2.1 AA
                </strong>
                .
              </p>
              <ul className="about-policy-list">
                <li>
                  <strong>עברית ו-RTL סמנטי:</strong> תמיכה מלאה בכיווניות ימין
                  לשמאל ומבנה כותרות ואזורי תוכן תקניים.
                </li>
                <li>
                  <strong>ניווט מקלדת וקישור דילוג:</strong> קישור &quot;דלג
                  לתוכן הראשי&quot;, פוקוס מקלדת מודגש וסגירת חלוניות במקש{" "}
                  <code className="about-inline-code" dir="ltr">
                    Escape
                  </code>
                  .
                </li>
                <li>
                  <strong>תמיכה בקוראי מסך (ARIA):</strong> שימוש בתפקידי{" "}
                  <code className="about-inline-code" dir="ltr">
                    dialog
                  </code>
                  ,{" "}
                  <code className="about-inline-code" dir="ltr">
                    switch
                  </code>
                  ,{" "}
                  <code className="about-inline-code" dir="ltr">
                    tablist
                  </code>{" "}
                  ואזורי הכרזה חיים (
                  <code className="about-inline-code" dir="ltr">
                    aria-live
                  </code>
                  ).
                </li>
                <li>
                  <strong>התאמות תצוגה ותנועה:</strong> תמיכה בהעדפת מערכת
                  להפחתת תנועה (
                  <code className="about-inline-code" dir="ltr">
                    prefers-reduced-motion
                  </code>
                  ), ערכות נושא בניגודיות גבוהה (שחור OLED ולבן), ומתג{" "}
                  <strong>טקסט מוגדל (נגישות)</strong> בהגדרות.
                </li>
              </ul>
              <p className="about-policy-paragraph">
                עודכן לאחרונה: <strong className="tabular-nums">02.12.2026</strong>.
                נתקלתם בקושי נגישות? ניתן לדווח ישירות ב-{" "}
                <a
                  href="https://github.com/Curium247/techniwhen/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="about-inline-link"
                  dir="ltr"
                >
                  github.com/Curium247/techniwhen/issues
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Open Source Policy (MIT) */}
      <div className="settings-group">
        <div className="settings-group-title">שקיפות וקהילה</div>
        <div className="settings-card">
          <button
            type="button"
            className="settings-row about-accordion-trigger"
            aria-expanded={openSourceOpen}
            onClick={() => setOpenSourceOpen((prev) => !prev)}
          >
            <div className="settings-row-leading">
              <span className="settings-row-icon event">
                <CodeIcon size={16} />
              </span>
              <div className="settings-row-text">
                <span className="settings-row-title">מדיניות קוד פתוח (MIT)</span>
                <span className="settings-row-sub">
                  פיתוח ברוח הקוד הפתוח עבור תלמידים
                </span>
              </div>
            </div>
            <span
              className={`about-accordion-chevron ${
                openSourceOpen ? "open" : ""
              }`}
              aria-hidden="true"
            >
              <ChevronDownIcon size={16} />
            </span>
          </button>

          {openSourceOpen && (
            <div className="about-policy-body">
              <p className="about-policy-paragraph">
                <strong className="about-ltr-inline" dir="ltr">
                  techniwhen
                </strong>{" "}
                מפותחת בקוד פתוח ברישיון{" "}
                <strong className="about-ltr-inline" dir="ltr">
                  MIT
                </strong>{" "}
                עבור תלמידים — קוד המקור והגרסאות של הפרויקט זמינים באופן פומבי
                ב-
                <span className="about-ltr-inline" dir="ltr">
                  GitHub
                </span>{" "}
                למען שקיפות מלאה, למידה ותרומות מהקהילה.
              </p>

              <div className="about-credits-section">
                <span className="about-credits-label">
                  נבנה באמצעות פרויקטי קוד פתוח:
                </span>
                <div className="about-tech-pills">
                  {OPEN_SOURCE_STACK.map((tech) => (
                    <span key={tech} className="about-tech-pill" dir="ltr">
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="about-footer-note">
        נבנה עבור תלמידי הטכני חיל האוויר חיפה
      </p>
    </div>
  );
};
