import React, { useState } from "react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  CodeIcon,
  GitHubIcon,
  ShieldIcon,
  UserIcon,
} from "./Icons";

const APP_CREATOR = import.meta.env.VITE_APP_CREATOR || "Curium";

const OPEN_SOURCE_STACK = [
  "React",
  "Vite",
  "Lucide Icons",
  "Catppuccin",
  "Cloudflare Workers",
];

export const AboutView: React.FC = () => {
  const [privacyOpen, setPrivacyOpen] = useState(true);
  const [openSourceOpen, setOpenSourceOpen] = useState(true);

  return (
    <div className="about-view">
      {/* App Identity Hero Card */}
      <div className="about-hero-card">
        <img
          src="/icons/icon-192.png"
          alt="סמל אפליקציית techniwhen"
          className="about-app-icon"
          width={72}
          height={72}
        />
        <div className="about-app-heading" dir="ltr">
          <h3 className="about-app-name">techniwhen</h3>
          <span className="about-version-pill tabular-nums">v2.6</span>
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
            <span className="settings-nav-chevron" aria-hidden="true">
              <ChevronLeftIcon size={16} />
            </span>
          </a>
        </div>
      </div>

      {/* Privacy Policy */}
      <div className="settings-group">
        <div className="settings-group-title">פרטיות ואבטחה</div>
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
                  ללא מעקב, ללא פרסומות, אחסון מקומי בלבד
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
                  <strong>ללא איסוף מידע אישי:</strong> האפליקציה אינה אוספת,
                  מוכרת או משתפת נתונים אישיים. אין חשבונות משתמש, אין כלי
                  אנליטיקה או מעקב, ואין פרסומות.
                </li>
                <li>
                  <strong>אחסון מקומי בלבד במכשיר:</strong> בחירת הכיתה, העדפות
                  יח&quot;ל ומקצועות, ערכת הנושא ומטמון המערכת לעבודה אופליין
                  נשמרים אך ורק מקומית במכשיר שלך (
                  <code className="about-inline-code" dir="ltr">
                    localStorage
                  </code>{" "}
                  ומטמון ה-
                  <code className="about-inline-code" dir="ltr">
                    Service Worker
                  </code>{" "}
                  של הדפדפן).
                </li>
                <li>
                  <strong>שליפת נתוני מערכת בלבד:</strong> נתוני המערכת,
                  השינויים ולוח המבחנים נשלפים מפורטל בית הספר הציבורי (
                  <code className="about-inline-code" dir="ltr">
                    techni.shahaf.site
                  </code>
                  ) דרך{" "}
                  <span className="about-ltr-inline" dir="ltr">
                    Cloudflare Workers
                  </span>{" "}
                  אך ורק לצורך הצגת המערכת, השינויים והמבחנים.
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Open Source Policy */}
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
                <span className="settings-row-title">מדיניות קוד פתוח</span>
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
                מפותחת בקוד פתוח עבור תלמידים — קוד המקור והגרסאות של הפרויקט
                זמינים באופן פומבי ב-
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
