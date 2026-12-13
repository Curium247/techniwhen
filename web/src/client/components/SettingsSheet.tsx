import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ClassesApiResponse,
  DetectedSubjectsSummary,
  GradeGroup,
  SyncWindowInfo,
  UiStyle,
  UserSettings,
} from "../../shared/types";
import {
  THEME_CATEGORY_LABELS,
  THEMES,
  ThemeCategory,
  UI_STYLES,
} from "../lib/themes";
import { PwaInstallState } from "../hooks/usePwaInstall";
import {
  getNotificationPermission,
  requestNotificationPermission,
} from "../lib/notifications";
import { AboutView } from "./AboutView";
import {
  BellIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  InfoIcon,
  RefreshIcon,
} from "./Icons";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (updater: (prev: UserSettings) => UserSettings) => void;
  classes: ClassesApiResponse;
  detectedSubjects: DetectedSubjectsSummary;
  syncInfo: SyncWindowInfo;
  isSendingTestNotif: boolean;
  isDeletingData: boolean;
  isOnline: boolean;
  isSyncing: boolean;
  lastUpdated: string;
  onManualSync: () => void;
  onSendTestNotification: () => Promise<NotificationPermission | "unsupported">;
  onDeleteAllData: () => Promise<void>;
  pwa: PwaInstallState;
}

const THEME_CATEGORIES: ThemeCategory[] = ["sketchbook", "creative", "classic"];

const UI_STYLE_SHORT_LABELS: Record<UiStyle, { title: string; subtitle: string }> = {
  sketchbook: { title: "סקצ'בוק", subtitle: "קווי דיו וטושים" },
  cozy: { title: "נעים", subtitle: "עגול ורך" },
  minimal: { title: "נקי", subtitle: "מודרני וחלק" },
};

const SwitchRow: React.FC<{
  title: string;
  subtitle?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ title, subtitle, checked, onChange }) => (
  <div className="settings-row">
    <div className="settings-row-text">
      <span className="settings-row-title">{title}</span>
      {subtitle && <span className="settings-row-sub">{subtitle}</span>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      className={`toggle-switch ${checked ? "checked" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  </div>
);

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  classes,
  detectedSubjects,
  syncInfo,
  isSendingTestNotif,
  isDeletingData,
  isOnline,
  isSyncing,
  lastUpdated,
  onManualSync,
  onSendTestNotification,
  onDeleteAllData,
  pwa,
}) => {
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [view, setView] = useState<"main" | "about">("main");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const sheetBodyRef = useRef<HTMLDivElement>(null);

  const availableClasses = useMemo(
    () => (settings.showCollegeClasses ? classes.all : classes.grades9To12),
    [classes, settings.showCollegeClasses]
  );

  const selectedClass = useMemo(
    () =>
      availableClasses.find((c) => c.cls === settings.selectedClsId) ??
      classes.all.find((c) => c.cls === settings.selectedClsId),
    [availableClasses, classes.all, settings.selectedClsId]
  );

  const grades: GradeGroup[] = settings.showCollegeClasses
    ? ["ט", "י", "יא", "יב", "יג", "יד"]
    : ["ט", "י", "יא", "יב"];

  const [selectedGrade, setSelectedGrade] = useState<GradeGroup>(
    selectedClass?.grade ?? "יב"
  );

  useEffect(() => {
    if (selectedClass?.grade) {
      setSelectedGrade(selectedClass.grade);
    }
  }, [selectedClass?.grade, open]);

  useEffect(() => {
    if (!open) {
      setView("main");
      setConfirmDelete(false);
      return;
    }
    setNotifPerm(getNotificationPermission());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (sheetBodyRef.current) {
      sheetBodyRef.current.scrollTop = 0;
    }
    setConfirmDelete(false);
  }, [view]);

  const classesInGrade = useMemo(
    () => availableClasses.filter((c) => c.grade === selectedGrade),
    [availableClasses, selectedGrade]
  );

  const handleToggleNotify = async (
    field: "notifyChanges" | "notifyExamsWeek",
    next: boolean
  ) => {
    if (next) {
      const p = await requestNotificationPermission();
      setNotifPerm(p);
    }
    onUpdateSettings((prev) => ({ ...prev, [field]: next }));
  };

  const handleTestNotifClick = async () => {
    const perm = await onSendTestNotification();
    setNotifPerm(perm);
  };

  const handleConfirmDelete = async () => {
    await onDeleteAllData();
    setConfirmDelete(false);
    setNotifPerm(getNotificationPermission());
  };

  const toggleHiddenSubject = (baseSubject: string) => {
    onUpdateSettings((prev) => {
      const cur = prev.subjectFilters.hiddenSubjects;
      const exists = cur.includes(baseSubject);
      const next = exists
        ? cur.filter((s) => s !== baseSubject)
        : [...cur, baseSubject];
      return {
        ...prev,
        subjectFilters: { ...prev.subjectFilters, hiddenSubjects: next },
      };
    });
  };

  const setUnitLevel = (baseSubject: string, level: string) => {
    onUpdateSettings((prev) => ({
      ...prev,
      subjectFilters: {
        ...prev.subjectFilters,
        unitLevels: {
          ...prev.subjectFilters.unitLevels,
          [baseSubject]: level,
        },
      },
    }));
  };

  if (!open) return null;

  const hiddenSet = new Set(settings.subjectFilters.hiddenSubjects);

  return (
    <div
      className="sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={view === "about" ? "אודות techniwhen" : "הגדרות"}
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        {view === "about" ? (
          <div className="sheet-header sheet-header-sub">
            <button
              type="button"
              className="sheet-back-btn"
              onClick={() => setView("main")}
              aria-label="חזרה להגדרות"
            >
              <ChevronRightIcon size={17} />
              <span>חזרה להגדרות</span>
            </button>
            <h2 className="sheet-title sheet-title-center">
              <span className="sk-highlight">אודות</span>
            </h2>
            <button
              type="button"
              className="icon-btn sheet-close-end"
              onClick={onClose}
              aria-label="סגור הגדרות"
            >
              <CloseIcon size={17} />
            </button>
          </div>
        ) : (
          <div className="sheet-header">
            <h2 className="sheet-title">
              <span className="sk-highlight">הגדרות</span>
            </h2>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="סגור הגדרות"
            >
              <CloseIcon size={17} />
            </button>
          </div>
        )}

        <div className="sheet-body" ref={sheetBodyRef}>
          {view === "about" ? (
            <AboutView
              onDeleteAllData={onDeleteAllData}
              isDeletingData={isDeletingData}
            />
          ) : (
            <>
              {/* 1. My Class */}
              <div className="settings-group">
                <div className="settings-group-title">הכיתה שלי</div>
                <div className="settings-card">
                  <div className="settings-row stacked">
                    <div
                      className="segmented full-width"
                      role="tablist"
                      aria-label="שכבה"
                    >
                      {grades.map((g) => (
                        <button
                          type="button"
                          key={g}
                          role="tab"
                          aria-selected={selectedGrade === g}
                          className={`segmented-btn ${
                            selectedGrade === g ? "active" : ""
                          }`}
                          onClick={() => setSelectedGrade(g)}
                        >
                          {g}&apos;
                        </button>
                      ))}
                    </div>

                    <div className="class-grid">
                      {classesInGrade.map((cls) => (
                        <button
                          type="button"
                          key={cls.cls}
                          className={`class-choice-btn ${
                            cls.cls === settings.selectedClsId ? "active" : ""
                          }`}
                          onClick={() =>
                            onUpdateSettings((prev) => ({
                              ...prev,
                              selectedClsId: cls.cls,
                            }))
                          }
                        >
                          {cls.displayName}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SwitchRow
                    title="הצג כיתות מכללה (יג'–יד')"
                    checked={settings.showCollegeClasses}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        showCollegeClasses: val,
                      }))
                    }
                  />
                </div>
              </div>

              {/* 2. My Subjects & Units Filter */}
              <div className="settings-group">
                <div className="settings-group-title">המקצועות והיח&quot;ל שלי</div>
                <div className="settings-card">
                  <SwitchRow
                    title="לשון עולים"
                    subtitle="כשכבוי — מסיר את כל שיעורי, שינויי ומבחני לשון עולים מהמערכת"
                    checked={settings.subjectFilters.includeLashonOlim}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        subjectFilters: {
                          ...prev.subjectFilters,
                          includeLashonOlim: val,
                        },
                      }))
                    }
                  />

                  <SwitchRow
                    title='פיזיקה 5 יח"ל'
                    subtitle='כשכבוי — מסיר את שיעורי ומבחני פיזיקה 5 יח"ל מהמערכת ולוח המבחנים'
                    checked={settings.subjectFilters.includePhysics5}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        subjectFilters: {
                          ...prev.subjectFilters,
                          includePhysics5: val,
                        },
                      }))
                    }
                  />

                  {detectedSubjects.multiUnitSubjects.map((opt) => {
                    const currentLevel =
                      settings.subjectFilters.unitLevels[opt.baseSubject] ??
                      "all";
                    return (
                      <div
                        className="settings-row stacked"
                        key={opt.baseSubject}
                      >
                        <div className="settings-row-text">
                          <span className="settings-row-title">
                            {opt.displayName} — בחירת יח&quot;ל
                          </span>
                          <span className="settings-row-sub">
                            הצג רק את רמת היחידות שלך במקצוע זה
                          </span>
                        </div>
                        <div className="segmented full-width">
                          <button
                            type="button"
                            className={`segmented-btn ${
                              currentLevel === "all" ? "active" : ""
                            }`}
                            onClick={() => setUnitLevel(opt.baseSubject, "all")}
                          >
                            הכל
                          </button>
                          {opt.unitLevels.map((lvl) => (
                            <button
                              type="button"
                              key={lvl}
                              className={`segmented-btn ${
                                currentLevel === lvl ? "active" : ""
                              }`}
                              onClick={() => setUnitLevel(opt.baseSubject, lvl)}
                            >
                              {lvl} יח&quot;ל
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {detectedSubjects.otherSubjects.length > 0 && (
                    <div className="settings-row stacked">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div className="settings-row-text">
                          <span className="settings-row-title">
                            הסתרת מקצועות / מגמות נוספות
                          </span>
                          <span className="settings-row-sub">
                            לחץ על מקצוע כדי להסתיר או להחזיר אותו למערכת
                          </span>
                        </div>
                        {settings.subjectFilters.hiddenSubjects.length > 0 && (
                          <button
                            type="button"
                            className="pill-ghost"
                            onClick={() =>
                              onUpdateSettings((prev) => ({
                                ...prev,
                                subjectFilters: {
                                  ...prev.subjectFilters,
                                  hiddenSubjects: [],
                                },
                              }))
                            }
                          >
                            הצג הכל
                          </button>
                        )}
                      </div>
                      <div className="hidden-subjects-wrap">
                        {detectedSubjects.otherSubjects.map((subj) => {
                          const isHidden = hiddenSet.has(subj.baseSubject);
                          return (
                            <button
                              type="button"
                              key={subj.baseSubject}
                              className={`subject-toggle-pill ${
                                isHidden ? "hidden-item" : ""
                              }`}
                              onClick={() =>
                                toggleHiddenSubject(subj.baseSubject)
                              }
                            >
                              {subj.displayName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <SwitchRow
                    title="הצג שעת אפס (07:25)"
                    checked={settings.showZeroHour}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        showZeroHour: val,
                      }))
                    }
                  />
                </div>
              </div>

              {/* 3. Design Studio: UI Style + 16 Themes + Accessibility */}
              <div className="settings-group">
                <div className="settings-group-title">עיצוב, סגנון וערכות נושא</div>
                <div className="settings-card">
                  {/* UI Style 3-way selector */}
                  <div className="settings-row stacked">
                    <div className="settings-row-text">
                      <span className="settings-row-title">סגנון ממשק</span>
                      <span className="settings-row-sub">
                        בחר בין מחברת מצוירת ביד, עיצוב רך ונעים, או ממשק נקי ומינימליסטי
                      </span>
                    </div>
                    <div
                      className="ui-style-grid"
                      role="radiogroup"
                      aria-label="סגנון ממשק"
                    >
                      {UI_STYLES.map((st) => {
                        const active = (settings.uiStyle ?? "sketchbook") === st.id;
                        const short = UI_STYLE_SHORT_LABELS[st.id];
                        return (
                          <button
                            key={st.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            className={`ui-style-card ${active ? "active" : ""}`}
                            title={st.description}
                            onClick={() =>
                              onUpdateSettings((prev) => ({
                                ...prev,
                                uiStyle: st.id,
                              }))
                            }
                          >
                            <span
                              className={`ui-style-preview preview-${st.id}`}
                              aria-hidden="true"
                            />
                            <span className="ui-style-name">{short.title}</span>
                            <span className="ui-style-desc">{short.subtitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Categorized Visual Theme Gallery */}
                  <div className="theme-gallery">
                    {THEME_CATEGORIES.map((category) => {
                      const items = THEMES.filter((t) => t.category === category);
                      if (items.length === 0) return null;
                      return (
                        <div className="theme-category-block" key={category}>
                          <div className="theme-category-header">
                            <span>{THEME_CATEGORY_LABELS[category]}</span>
                            <span className="tabular-nums">{items.length}</span>
                          </div>
                          <div className="theme-grid">
                            {items.map((t) => {
                              const active = settings.theme === t.id;
                              const [, surface, ink, accent] = t.swatches;
                              const dots = (t.markerSwatches ?? [accent]).slice(0, 4);
                              return (
                                <button
                                  type="button"
                                  key={t.id}
                                  className={`theme-swatch ${active ? "active" : ""}`}
                                  title={t.description}
                                  aria-pressed={active}
                                  onClick={() =>
                                    onUpdateSettings((prev) => ({
                                      ...prev,
                                      theme: t.id,
                                    }))
                                  }
                                >
                                  <div
                                    className="theme-preview-card sk-paper"
                                    data-theme={t.id}
                                    style={{
                                      borderColor: ink,
                                    }}
                                  >
                                    <span
                                      className="theme-preview-mini-bar"
                                      style={{
                                        backgroundColor: surface,
                                        borderColor: ink,
                                        boxShadow: `2px 2px 0 ${accent}`,
                                      }}
                                    />
                                    <span className="theme-preview-dots">
                                      {dots.map((dotColor, idx) => (
                                        <span
                                          key={idx}
                                          className="theme-preview-dot"
                                          style={{ backgroundColor: dotColor }}
                                        />
                                      ))}
                                    </span>
                                  </div>
                                  <span className="theme-name">
                                    <span>{t.label}</span>
                                    {active && (
                                      <span className="theme-check-badge" aria-hidden="true">
                                        <CheckIcon size={11} />
                                      </span>
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <SwitchRow
                    title="טקסט מוגדל (נגישות)"
                    subtitle="מגדיל את גודל הגופן באפליקציה לקריאות נוחה יותר"
                    checked={settings.largeText}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        largeText: val,
                      }))
                    }
                  />
                </div>
              </div>

              {/* 4. Battery-Saving Sync */}
              <div className="settings-group">
                <div className="settings-group-title">סנכרון חסכוני בסוללה</div>
                <div className="settings-card">
                  <SwitchRow
                    title="הפעל ריצה וסנכרון ברקע"
                    subtitle="מעדכן אוטומטית את המערכת, השינויים והמבחנים ברקע"
                    checked={settings.backgroundSyncEnabled}
                    onChange={(val) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        backgroundSyncEnabled: val,
                      }))
                    }
                  />

                  <div className="settings-row">
                    <div className="settings-row-text">
                      <span className="settings-row-title">לוח זמנים אוטומטי</span>
                      <span className="settings-row-sub">
                        {syncInfo.windowLabelHe}
                      </span>
                    </div>
                    <span
                      className={`sync-dot ${
                        !isOnline ? "offline" : isSyncing ? "syncing" : "online"
                      }`}
                    />
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-text">
                      <span className="settings-row-title">הסנכרון הבא</span>
                      <span className="settings-row-sub tabular-nums">
                        {!settings.backgroundSyncEnabled
                          ? "ריצה ברקע מושבתת — ניתן לסנכרן ידנית למטה"
                          : isOnline
                          ? syncInfo.statusLabelHe
                          : "מצב לא מקוון — יסונכרן אוטומטית כשיחזור החיבור"}
                      </span>
                    </div>
                  </div>

                  {lastUpdated && (
                    <div className="settings-row">
                      <div className="settings-row-text">
                        <span className="settings-row-title">
                          עדכון אחרון באתר בית הספר
                        </span>
                        <span className="settings-row-sub tabular-nums">
                          {lastUpdated}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="settings-row">
                    <button
                      type="button"
                      className="action-btn full"
                      onClick={onManualSync}
                      disabled={isSyncing}
                    >
                      <RefreshIcon size={15} />
                      {isSyncing ? "מסנכרן כעת..." : "סנכרן עכשיו"}
                    </button>
                  </div>
                </div>
              </div>

              {/* 5. Notifications */}
              <div className="settings-group">
                <div className="settings-group-title">התראות</div>
                <div className="settings-card">
                  <SwitchRow
                    title="ביטולים והחלפות מורה"
                    subtitle="התראה כשמופיע ביטול במערכת שעות או החלפת מורה"
                    checked={settings.notifyChanges}
                    onChange={(val) =>
                      void handleToggleNotify("notifyChanges", val)
                    }
                  />
                  <SwitchRow
                    title="מבחנים קרובים"
                    subtitle="תזכורות אוטומטיות לפי הימים שנבחרו לפני כל מבחן"
                    checked={settings.notifyExamsWeek}
                    onChange={(val) =>
                      void handleToggleNotify("notifyExamsWeek", val)
                    }
                  />
                  {settings.notifyExamsWeek && (
                    <div className="settings-row stacked">
                      <div className="settings-row-text">
                        <span className="settings-row-title">מתי להזכיר לפני מבחן</span>
                        <span className="settings-row-sub">
                          בחר את התזמונים שתרצה לקבל בהם התראה
                        </span>
                      </div>
                      <div className="hidden-subjects-wrap">
                        {[
                          { days: 7, label: "7 ימים לפני" },
                          { days: 3, label: "3 ימים לפני" },
                          { days: 1, label: "יום לפני" },
                          { days: 0, label: "ביום המבחן" },
                        ].map((opt) => {
                          const active = (settings.examReminderDays ?? [7, 3, 1]).includes(
                            opt.days,
                          );
                          return (
                            <button
                              type="button"
                              key={opt.days}
                              className={`subject-toggle-pill ${active ? "" : "hidden-item"}`}
                              aria-pressed={active}
                              onClick={() =>
                                onUpdateSettings((prev) => {
                                  const cur = prev.examReminderDays ?? [7, 3, 1];
                                  const exists = cur.includes(opt.days);
                                  const next = exists
                                    ? cur.length > 1
                                      ? cur.filter((d) => d !== opt.days)
                                      : cur
                                    : [...cur, opt.days].sort((a, b) => b - a);
                                  return { ...prev, examReminderDays: next };
                                })
                              }
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="settings-row stacked">
                    <div className="settings-row-text">
                      <span className="settings-row-title">הרשאת דפדפן</span>
                      <span className="settings-row-sub">
                        {notifPerm === "granted"
                          ? "מאושרת — התראות דפדפן פעילות"
                          : notifPerm === "denied"
                          ? "חסומה בדפדפן — יוצגו התראות בתוך האפליקציה"
                          : "אשר התראות כדי לקבל עדכונים גם כשהאפליקציה ברקע"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="action-btn full"
                      onClick={() => void handleTestNotifClick()}
                      disabled={isSendingTestNotif}
                    >
                      <BellIcon size={15} />
                      {isSendingTestNotif
                        ? "שולח בדיקה..."
                        : "שלח התראת בדיקה"}
                    </button>
                  </div>
                </div>
              </div>

              {/* 6. Install App (Chrome & Firefox) */}
              <div className="settings-group">
                <div className="settings-group-title">
                  התקנת אפליקציה (Chrome &amp; Firefox)
                </div>
                <div className="settings-card">
                  <div className="settings-row stacked">
                    <div className="settings-row-text">
                      <span className="settings-row-title">
                        {pwa.isInstalled
                          ? "מותקן כאפליקציה ✓"
                          : "התקן את techniwhen למסך הבית"}
                      </span>
                      <span className="settings-row-sub">
                        {pwa.isInstalled
                          ? "האפליקציה פועלת במצב עצמאי עם שמירה אוטומטית למצב אופליין."
                          : pwa.canNativePrompt
                          ? "התקנה מיידית בלחיצה אחת ישירות מהדפדפן."
                          : pwa.browser === "firefox-android"
                          ? "ב-Firefox באנדרואיד: תפריט ⋮ ← התקן / הוסף למסך הבית."
                          : pwa.browser === "firefox-desktop"
                          ? "נתמך ב-Firefox וב-Chrome עם עבודה מלאה גם ללא אינטרנט."
                          : "זמין להתקנה מ-Chrome, Edge, Firefox ו-Safari."}
                      </span>
                    </div>
                    {!pwa.isInstalled && (
                      <button
                        type="button"
                        className="action-btn primary full"
                        onClick={() => void pwa.triggerInstall()}
                      >
                        <DownloadIcon size={16} />
                        {pwa.canNativePrompt
                          ? "התקן אפליקציה עכשיו"
                          : "הוראות התקנה (Chrome / Firefox / Safari)"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 7. Privacy & Right to Deletion */}
              <div className="settings-group">
                <div className="settings-group-title">פרטיות ונתונים</div>
                <div className="settings-card">
                  <div className="settings-row stacked">
                    <div className="settings-row-text">
                      <span className="settings-row-title">
                        מחק את כל הנתונים שלי
                      </span>
                      <span className="settings-row-sub">
                        מוחק את כל ההעדפות המקומיות, המטמון ורישום ההתראות ומאפס
                        לברירת המחדל
                      </span>
                    </div>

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
                          האם למחוק לצמיתות את כל הנתונים השמורים וההתראות?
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
                </div>
              </div>

              {/* 8. About */}
              <div className="settings-group">
                <div className="settings-group-title">אודות</div>
                <div className="settings-card">
                  <button
                    type="button"
                    className="settings-row settings-nav-row"
                    onClick={() => setView("about")}
                  >
                    <div className="settings-row-leading">
                      <span className="settings-row-icon accent">
                        <InfoIcon size={17} />
                      </span>
                      <div className="settings-row-text">
                        <span className="settings-row-title">אודות techniwhen</span>
                        <span className="settings-row-sub">
                          יוצר האפליקציה, פרטיות, תנאי שימוש, נגישות ו-GitHub
                        </span>
                      </div>
                    </div>
                    <span className="settings-row-chevron" aria-hidden="true">
                      <ChevronLeftIcon size={17} />
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
