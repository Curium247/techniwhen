import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SUBJECT_FILTERS,
  DEFAULT_USER_SETTINGS,
  UserSettings,
} from "../shared/types";
import {
  detectSubjects,
  filterChanges,
  filterEvents,
  filterExams,
  processWeekSchedule,
} from "../shared/scheduleEngine";
import {
  applyLargeTextToDocument,
  applyThemeToDocument,
  clearAllLocalData,
  loadSettings,
  saveSettings,
} from "./lib/storage";
import { deleteMyDataFromPython } from "./lib/pushClient";
import { ToastMessage } from "./lib/notifications";
import {
  isNativeApp,
  registerNativeBackHandler,
  registerNativeNavigation,
} from "./lib/native";
import { useScheduleSync } from "./hooks/useScheduleSync";
import { usePwaInstall } from "./hooks/usePwaInstall";
import { ScheduleView } from "./components/ScheduleView";
import { ChangesView } from "./components/ChangesView";
import { ExamsView } from "./components/ExamsView";
import { EventsView } from "./components/EventsView";
import { DetailItem, DetailSheet } from "./components/DetailSheet";
import { SettingsSheet } from "./components/SettingsSheet";
import { InstallGuideModal } from "./components/InstallGuideModal";
import {
  CalendarIcon,
  ChangesIcon,
  ChevronDownIcon,
  CloseIcon,
  DownloadIcon,
  EventsIcon,
  ExamsIcon,
  PlaneIcon,
  RefreshIcon,
  SettingsIcon,
  WifiOffIcon,
} from "./components/Icons";

type TabId = "schedule" | "changes" | "exams" | "events";

function parseTabFromUrl(rawUrl: string): TabId | null {
  try {
    const u = new URL(rawUrl, window.location.origin);
    const tab = u.searchParams.get("tab");
    if (tab === "schedule" || tab === "changes" || tab === "exams" || tab === "events") {
      return tab;
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

function getInitialTab(): TabId {
  if (typeof window === "undefined") return "schedule";
  return parseTabFromUrl(window.location.href) ?? "schedule";
}

function getInitialDayIndex(): number {
  const dow = new Date().getDay(); // 0=Sun..6=Sat
  return dow === 6 ? 0 : dow;
}

export const App: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<TabId>(getInitialTab);
  const [weekMode, setWeekMode] = useState<"current" | "next">("current");
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(getInitialDayIndex);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isDeletingData, setIsDeletingData] = useState(false);

  const pushToast = useCallback((msg: ToastMessage) => {
    setToasts((prev) => [...prev.slice(-2), msg]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== msg.id));
    }, 4500);
  }, []);

  const updateSettings = useCallback(
    (updater: (prev: UserSettings) => UserSettings) => {
      setSettings((prev) => {
        const next = updater(prev);
        saveSettings(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    applyLargeTextToDocument(settings.largeText);
  }, [settings.largeText]);

  const {
    classes,
    bundle,
    isLoading,
    isSyncing,
    isOnline,
    error,
    syncInfo,
    isSendingTestNotif,
    manualSync,
    refreshPythonPushStatus,
    sendSmartTestNotification,
    suppressAutoSyncOnce,
  } = useScheduleSync(settings, pushToast);

  // Refresh live Python push status whenever Settings is opened
  useEffect(() => {
    if (settingsOpen) {
      void refreshPythonPushStatus();
    }
  }, [settingsOpen, refreshPythonPushStatus]);

  // Support tab navigation when clicking a Web Push / OS notification
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "NOTIFICATION_NAVIGATE" && typeof event.data.url === "string") {
        const targetTab = parseTabFromUrl(event.data.url);
        if (targetTab) {
          setActiveTab(targetTab);
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onSwMessage);
    };
  }, []);

  // Android: open the right tab when a notification is tapped
  useEffect(() => {
    return registerNativeNavigation((tab) => {
      const target = parseTabFromUrl(`/?tab=${encodeURIComponent(tab)}`);
      if (target) {
        setDetail(null);
        setSettingsOpen(false);
        setActiveTab(target);
      }
    });
  }, []);

  // Android hardware back button: close sheets first, then return to the schedule tab
  const backStateRef = React.useRef({ detail, settingsOpen, activeTab });
  backStateRef.current = { detail, settingsOpen, activeTab };
  useEffect(() => {
    return registerNativeBackHandler(() => {
      const st = backStateRef.current;
      if (st.detail) {
        setDetail(null);
        return true;
      }
      if (st.settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (st.activeTab !== "schedule") {
        setActiveTab("schedule");
        return true;
      }
      return false;
    });
  }, []);

  const pwa = usePwaInstall();

  const selectedClass = useMemo(
    () => classes.all.find((c) => c.cls === settings.selectedClsId) ?? null,
    [classes.all, settings.selectedClsId]
  );

  // Never render stale bundle data belonging to a previously selected class
  const activeBundle = useMemo(
    () => (bundle && bundle.cls === settings.selectedClsId ? bundle : null),
    [bundle, settings.selectedClsId]
  );

  const selectedClassName = useMemo(() => {
    return (
      selectedClass?.displayName ??
      activeBundle?.className ??
      `כיתה ${settings.selectedClsId}`
    );
  }, [selectedClass, activeBundle?.className, settings.selectedClsId]);

  const detectedSubjects = useMemo(
    () =>
      activeBundle
        ? detectSubjects(activeBundle, selectedClass ?? activeBundle.className)
        : {
            multiUnitSubjects: [],
            otherSubjects: [],
            hasLashonOlim: false,
            hasPhysics5: false,
          },
    [activeBundle, selectedClass]
  );

  const currentWeek = useMemo(() => {
    if (!activeBundle) return [];
    return processWeekSchedule(
      activeBundle.weeks.current,
      activeBundle.bellSchedule,
      settings,
      selectedClass ?? activeBundle.className
    );
  }, [activeBundle, settings, selectedClass]);

  const nextWeek = useMemo(() => {
    if (!activeBundle) return [];
    return processWeekSchedule(
      activeBundle.weeks.next,
      activeBundle.bellSchedule,
      settings,
      selectedClass ?? activeBundle.className
    );
  }, [activeBundle, settings, selectedClass]);

  const filteredChanges = useMemo(() => {
    if (!activeBundle) return [];
    return filterChanges(
      activeBundle.changes,
      settings.subjectFilters,
      true,
      activeBundle,
      selectedClass ?? activeBundle.className
    );
  }, [activeBundle, settings.subjectFilters, selectedClass]);

  const filteredExams = useMemo(() => {
    if (!activeBundle) return [];
    return filterExams(
      activeBundle.exams,
      settings.subjectFilters,
      activeBundle,
      selectedClass ?? activeBundle.className
    );
  }, [activeBundle, settings.subjectFilters, selectedClass]);

  const filteredEvents = useMemo(() => {
    if (!activeBundle) return [];
    return filterEvents(
      activeBundle.events,
      selectedClass ?? activeBundle.className
    );
  }, [activeBundle, selectedClass]);

  const handleTestNotification = useCallback(() => {
    return sendSmartTestNotification();
  }, [sendSmartTestNotification]);

  const handleDeleteAllData = useCallback(async () => {
    setIsDeletingData(true);
    try {
      suppressAutoSyncOnce();
      const pyResult = isNativeApp()
        ? { ok: true, offline: true }
        : await deleteMyDataFromPython();
      await clearAllLocalData();

      const freshDefaults: UserSettings = {
        ...DEFAULT_USER_SETTINGS,
        subjectFilters: {
          ...DEFAULT_SUBJECT_FILTERS,
          unitLevels: {},
          hiddenSubjects: [],
        },
      };
      applyThemeToDocument(freshDefaults.theme);
      applyLargeTextToDocument(freshDefaults.largeText);
      setSettings(freshDefaults);

      pushToast({
        id: `delete-all-data-${Date.now()}`,
        title: "כל הנתונים נמחקו בהצלחה",
        body: pyResult.offline
          ? "הנתונים המקומיים, המטמון ומנוי הדפדפן נמחקו ואופסו לברירת המחדל."
          : "כל הנתונים המקומיים, המטמון ורישום ההתראות ברקע נמחקו ואופסו לברירת המחדל.",
      });
    } finally {
      setIsDeletingData(false);
    }
  }, [pushToast, suppressAutoSyncOnce]);

  const showInstallBanner = !pwa.isInstalled && !pwa.bannerDismissed;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        דלג לתוכן הראשי
      </a>

      {/* Soft Frosted-Glass Header */}
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-group">
            <span className="brand-icon" aria-hidden="true">
              <PlaneIcon size={15} />
            </span>
            <span className="brand-title">techniwhen</span>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="class-pill"
              onClick={() => setSettingsOpen(true)}
              title="החלף כיתה או פתח הגדרות"
            >
              <span
                className={`sync-dot ${
                  !isOnline ? "offline" : isSyncing ? "syncing" : "online"
                }`}
              />
              <span>{selectedClassName}</span>
              <ChevronDownIcon size={13} />
            </button>

            <button
              type="button"
              className={`icon-btn ${isSyncing ? "spinning" : ""}`}
              onClick={() => void manualSync()}
              disabled={isSyncing}
              aria-label="סנכרן עכשיו"
              title="סנכרן עכשיו"
            >
              <RefreshIcon size={15} />
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="הגדרות"
              title="הגדרות"
            >
              <SettingsIcon size={17} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="app-main">
        {/* Offline Banner */}
        {!isOnline && (
          <div className="subtle-banner offline-banner" role="status">
            <div className="subtle-banner-content">
              <WifiOffIcon size={16} />
              <div>
                <div className="subtle-banner-text">מצב לא מקוון</div>
                <div className="subtle-banner-sub">
                  מציג מערכת שמורה מהמכשיר • יתעדכן אוטומטית כשיחזור החיבור
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dismissible Subtle PWA Install Pill */}
        {showInstallBanner && (
          <div className="subtle-banner">
            <div className="subtle-banner-content">
              <DownloadIcon size={16} />
              <div>
                <div className="subtle-banner-text">התקן את techniwhen כאפליקציה</div>
                <div className="subtle-banner-sub">
                  פתיחה מיידית במסך מלא ועבודה גם אופליין (Chrome / Firefox)
                </div>
              </div>
            </div>
            <div className="banner-actions">
              <button
                type="button"
                className="pill-cta"
                onClick={() => void pwa.triggerInstall()}
              >
                התקן
              </button>
              <button
                type="button"
                className="pill-ghost"
                onClick={pwa.dismissBanner}
                aria-label="סגור הצעת התקנה"
              >
                <CloseIcon size={15} />
              </button>
            </div>
          </div>
        )}

        {/* Loading / Error / Active Tab */}
        {isLoading && !activeBundle ? (
          <div className="skeleton-list" aria-label="טוען מערכת שעות">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        ) : error && !activeBundle ? (
          <div className="empty-state">
            <div className="empty-icon">
              <WifiOffIcon size={22} />
            </div>
            <div className="empty-title">לא הצלחנו לטעון את המערכת</div>
            <div className="empty-sub">{error}</div>
            <button
              type="button"
              className="action-btn primary"
              style={{ marginTop: 8 }}
              onClick={() => void manualSync()}
            >
              <RefreshIcon size={15} />
              נסה שוב
            </button>
          </div>
        ) : (
          <>
            {activeTab === "schedule" && (
              <ScheduleView
                currentWeek={currentWeek}
                nextWeek={nextWeek}
                weekMode={weekMode}
                onWeekModeChange={setWeekMode}
                selectedDayIndex={selectedDayIndex}
                onSelectDayIndex={setSelectedDayIndex}
                lastUpdated={activeBundle?.lastUpdated ?? ""}
                onSelectBlock={(item, dayName) =>
                  setDetail({ kind: "block", item, dayName })
                }
              />
            )}

            {activeTab === "changes" && (
              <ChangesView
                changes={filteredChanges}
                onSelectChange={(item) => setDetail({ kind: "change", item })}
              />
            )}

            {activeTab === "exams" && (
              <ExamsView
                exams={filteredExams}
                className={selectedClassName}
                onSelectExam={(item) => setDetail({ kind: "exam", item })}
              />
            )}

            {activeTab === "events" && (
              <EventsView
                events={filteredEvents}
                messages={activeBundle?.messages ?? []}
                onSelectEvent={(item) => setDetail({ kind: "event", item })}
              />
            )}
          </>
        )}
      </main>

      {/* Translucent iOS / GNOME Bottom Navigation */}
      <nav className="bottom-nav" aria-label="ניווט ראשי">
        <div className="bottom-nav-inner">
          <button
            type="button"
            className={`nav-tab ${activeTab === "schedule" ? "active" : ""}`}
            onClick={() => setActiveTab("schedule")}
          >
            <span className="nav-tab-icon-wrap">
              <CalendarIcon size={19} />
            </span>
            <span>מערכת</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === "changes" ? "active" : ""}`}
            onClick={() => setActiveTab("changes")}
          >
            <span className="nav-tab-icon-wrap">
              <ChangesIcon size={19} />
              {filteredChanges.length > 0 && (
                <span className="nav-badge">{filteredChanges.length}</span>
              )}
            </span>
            <span>שינויים</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === "exams" ? "active" : ""}`}
            onClick={() => setActiveTab("exams")}
          >
            <span className="nav-tab-icon-wrap">
              <ExamsIcon size={19} />
              {filteredExams.length > 0 && (
                <span className="nav-badge exam-badge">{filteredExams.length}</span>
              )}
            </span>
            <span>מבחנים</span>
          </button>

          <button
            type="button"
            className={`nav-tab ${activeTab === "events" ? "active" : ""}`}
            onClick={() => setActiveTab("events")}
          >
            <span className="nav-tab-icon-wrap">
              <EventsIcon size={19} />
            </span>
            <span>אירועים</span>
          </button>
        </div>
      </nav>

      {/* Modals & Sheets */}
      <DetailSheet
        detail={detail}
        selectedClassName={selectedClassName}
        onClose={() => setDetail(null)}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        classes={classes}
        detectedSubjects={detectedSubjects}
        syncInfo={syncInfo}
        isSendingTestNotif={isSendingTestNotif}
        isDeletingData={isDeletingData}
        isOnline={isOnline}
        isSyncing={isSyncing}
        lastUpdated={activeBundle?.lastUpdated ?? ""}
        onManualSync={() => void manualSync()}
        onSendTestNotification={handleTestNotification}
        onDeleteAllData={handleDeleteAllData}
        pwa={pwa}
      />

      <InstallGuideModal
        open={pwa.guideOpen}
        browser={pwa.browser}
        canNativePrompt={pwa.canNativePrompt}
        onNativeInstall={() => void pwa.triggerInstall()}
        onClose={pwa.closeGuide}
      />

      {/* In-App Toast Fallback Notifications */}
      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div className="toast-item" key={t.id}>
              <div>
                <div className="settings-row-title" style={{ fontSize: 13.5 }}>
                  {t.title}
                </div>
                {t.body && (
                  <div className="settings-row-sub" style={{ fontSize: 12 }}>
                    {t.body}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="pill-ghost"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== t.id))
                }
                aria-label="סגור הודעה"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
