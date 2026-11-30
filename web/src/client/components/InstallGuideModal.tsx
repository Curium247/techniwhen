import React, { useEffect, useState } from "react";
import { BrowserKind } from "../hooks/usePwaInstall";
import { CloseIcon, DownloadIcon, PlaneIcon } from "./Icons";

interface InstallGuideModalProps {
  open: boolean;
  browser: BrowserKind;
  canNativePrompt: boolean;
  onNativeInstall: () => void;
  onClose: () => void;
}

type GuideTab = "firefox-android" | "firefox-desktop" | "chromium" | "safari-ios";

function defaultTabForBrowser(browser: BrowserKind): GuideTab {
  if (browser === "firefox-android") return "firefox-android";
  if (browser === "firefox-desktop") return "firefox-desktop";
  if (browser === "safari-ios") return "safari-ios";
  return "chromium";
}

export const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  open,
  browser,
  canNativePrompt,
  onNativeInstall,
  onClose,
}) => {
  const [tab, setTab] = useState<GuideTab>(() => defaultTabForBrowser(browser));

  useEffect(() => {
    if (open) setTab(defaultTabForBrowser(browser));
  }, [open, browser]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div className="brand-group">
            <span className="brand-icon">
              <PlaneIcon size={15} />
            </span>
            <h2 className="sheet-title">התקנת techniwhen כאפליקציה</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="סגור"
          >
            <CloseIcon size={17} />
          </button>
        </div>

        <div className="sheet-body">
          <div className="segmented full-width" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "chromium"}
              className={`segmented-btn ${tab === "chromium" ? "active" : ""}`}
              onClick={() => setTab("chromium")}
            >
              Chrome / Edge
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "firefox-android"}
              className={`segmented-btn ${tab === "firefox-android" ? "active" : ""}`}
              onClick={() => setTab("firefox-android")}
            >
              Firefox נייד
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "firefox-desktop"}
              className={`segmented-btn ${tab === "firefox-desktop" ? "active" : ""}`}
              onClick={() => setTab("firefox-desktop")}
            >
              Firefox מחשב
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "safari-ios"}
              className={`segmented-btn ${tab === "safari-ios" ? "active" : ""}`}
              onClick={() => setTab("safari-ios")}
            >
              Safari / iOS
            </button>
          </div>

          {tab === "chromium" && (
            <div className="install-steps">
              {canNativePrompt && (
                <button
                  type="button"
                  className="action-btn primary full"
                  onClick={onNativeInstall}
                >
                  <DownloadIcon size={16} />
                  התקן עכשיו בלחיצה אחת
                </button>
              )}
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <div className="settings-row-title">פתח את תפריט הדפדפן</div>
                  <div className="settings-row-sub">
                    באנדרואיד: לחץ על <strong>⋮</strong> בפינה העליונה. במחשב: לחץ על סמל ההתקנה בשורת הכתובת.
                  </div>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <div className="settings-row-title">בחר &ldquo;התקן אפליקציה&rdquo; או &ldquo;הוסף למסך הבית&rdquo;</div>
                  <div className="settings-row-sub">
                    האפליקציה תיפתח במסך מלא ותשמור את המערכת שלך גם בלי אינטרנט.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "firefox-android" && (
            <div className="install-steps">
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <div className="settings-row-title">פתח את תפריט Firefox</div>
                  <div className="settings-row-sub">
                    לחץ על כפתור התפריט <strong>⋮</strong> בשורת הכתובת (למטה או למעלה).
                  </div>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <div className="settings-row-title">בחר &ldquo;התקן&rdquo; (Install) או &ldquo;הוסף למסך הבית&rdquo;</div>
                  <div className="settings-row-sub">
                    Firefox מזהה אוטומטית את ה-PWA ומתקין את <strong>techniwhen</strong> עם האייקון המלא במסך הבית.
                  </div>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">3</span>
                <div>
                  <div className="settings-row-title">עבודה מהירה גם אופליין</div>
                  <div className="settings-row-sub">
                    אחרי פתיחה אחת, המערכת נשמרת במכשיר ונפתחת מיד גם ללא קליטה.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "firefox-desktop" && (
            <div className="install-steps">
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <div className="settings-row-title">הוסף לסימניות או לשורת הקיצורים</div>
                  <div className="settings-row-sub">
                    לחץ <strong>Ctrl + D</strong> (או <strong>⌘ + D</strong> במק) כדי לשמור גישה מיידית, או גרור את סמל המנעול בשורת הכתובת אל שולחן העבודה.
                  </div>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <div className="settings-row-title">טיפ לחלון אפליקציה נקי ב-Firefox</div>
                  <div className="settings-row-sub">
                    ניתן להצמיד את הלשונית (<strong>לחיצה ימנית ← הצמד לשונית</strong>) או להשתמש בתוסף <em>Progressive Web Apps for Firefox</em> להפעלה בחלון עצמאי.
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "safari-ios" && (
            <div className="install-steps">
              <div className="install-step">
                <span className="install-step-num">1</span>
                <div>
                  <div className="settings-row-title">לחץ על כפתור השיתוף ↑</div>
                  <div className="settings-row-sub">
                    נמצא בתחתית המסך ב-Safari (ריבוע עם חץ כלפי מעלה).
                  </div>
                </div>
              </div>
              <div className="install-step">
                <span className="install-step-num">2</span>
                <div>
                  <div className="settings-row-title">בחר &ldquo;הוסף למסך הבית&rdquo; (Add to Home Screen)</div>
                  <div className="settings-row-sub">
                    אשר עם &ldquo;הוסף&rdquo; — האפליקציה תופיע במסך הבית ותיפתח במסך מלא.
                  </div>
                </div>
              </div>
            </div>
          )}

          <button type="button" className="action-btn full" onClick={onClose}>
            הבנתי, סגור
          </button>
        </div>
      </div>
    </div>
  );
};
