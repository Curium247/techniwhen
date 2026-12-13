import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SUBJECT_FILTERS,
  DEFAULT_USER_SETTINGS,
  NotificationHistoryItem,
  StudyTask,
  StudyTaskTargetKind,
  ThemeId,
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
  applyUiStyleToDocument,
  clearAllLocalData,
  loadNotificationHistory,
  loadSettings,
  loadStudyTasks,
  saveNotificationHistory,
  saveSettings,
  saveStudyTasks,
} from "./lib/storage";
import { THEME_BY_ID } from "./lib/themes";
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
import { TasksView } from "./components/TasksView";
import { EventsView } from "./components/EventsView";
import { DetailItem, DetailSheet } from "./components/DetailSheet";
import { SettingsSheet } from "./components/SettingsSheet";
import { InstallGuideModal } from "./components/InstallGuideModal";
import { QuickSearchModal, QuickSearchResult } from "./components/QuickSearchModal";
import { NotificationCenterSheet } from "./components/NotificationCenterSheet";
import { EmptyIllustration, SketchyFilterSvg } from "./components/SketchIllustrations";
import {
  BellIcon,
  CalendarIcon,
  ChangesIcon,
  ChecklistIcon,
  ChevronDownIcon,
  CloseIcon,
  DownloadIcon,
  EventsIcon,
  ExamsIcon,
  PlaneIcon,
  RefreshIcon,
  SearchIcon,
  SettingsIcon,
  WifiOffIcon,
} from "./components/Icons";

type TabId = "schedule" | "changes" | "exams" | "tasks" | "events";

const QUICK_THEME_CYCLE: ThemeId[] = [
  "notebook",
  "watercolor",
  "chalkboard",
  "blueprint",
  "neon",
  "oled",
];

function parseTabFromUrl(rawUrl: string): TabId | null {
  try {
    const u = new URL(rawUrl, window.location.origin);
    const tab = u.searchParams.get("tab");
    if (
      tab === "schedule" ||
      tab === "changes" ||
      tab === "exams" ||
      tab === "tasks" ||
      tab === "events"
    ) {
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifCenterOpen, setNotifCenterOpen] = useState(false);
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isDeletingData, setIsDeletingData] = useState(false);
  const [tasks, setTasks] = useState<StudyTask[]>(() => loadStudyTasks());
  const [notifHistory, setNotifHistory] = useState<NotificationHistoryItem[]>(() =>
    loadNotificationHistory(),
  );

  const pushToast = useCallback((msg: ToastMessage) => {
    setToasts((prev) => [...prev.slice(-2), msg]);
    setNotifHistory(loadNotificationHistory());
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
    [],
  );

  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    applyUiStyleToDocument(settings.uiStyle);
  }, [settings.uiStyle]);

  useEffect(() => {
    applyLargeTextToDocument(settings.largeText);
  }, [settings.largeText]);

  // Global Ctrl+K / Cmd+K Quick Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  useEffect(() => {
    if (settingsOpen) {
      void refreshPythonPushStatus();
    }
  }, [settingsOpen, refreshPythonPushStatus]);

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

  // Android APK: open the right tab when a native notification is tapped
  useEffect(() => {
    return registerNativeNavigation((tab) => {
      const target = parseTabFromUrl(`/?tab=${encodeURIComponent(tab)}`);
      if (target) {
        setDetail(null);
        setSettingsOpen(false);
        setSearchOpen(false);
        setNotifCenterOpen(false);
        setActiveTab(target);
      }
    });
  }, []);

  // Android APK: hardware back button closes open sheets/modals before navigating home
  const backStateRef = React.useRef({
    detail,
    settingsOpen,
    searchOpen,
    notifCenterOpen,
    activeTab,
  });
  backStateRef.current = {
    detail,
    settingsOpen,
    searchOpen,
    notifCenterOpen,
    activeTab,
  };
  useEffect(() => {
    return registerNativeBackHandler(() => {
      const st = backStateRef.current;
      if (st.searchOpen) {
        setSearchOpen(false);
        return true;
      }
      if (st.notifCenterOpen) {
        setNotifCenterOpen(false);
        return true;
      }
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
    [classes.all, settings.selectedClsId],
  );

  const activeBundle = useMemo(
    () => (bundle && bundle.cls === settings.selectedClsId ? bundle : null),
    [bundle, settings.selectedClsId],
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
    [activeBundle, selectedClass],
  );

  const subjectOptionsForTasks = useMemo(() => {
    const names = new Set<string>();
    for (const s of detectedSubjects.multiUnitSubjects) names.add(s.baseSubject);
    for (const s of detectedSubjects.otherSubjects) names.add(s.baseSubject);
    return Array.from(names).sort((a, b) => a.localeCompare(b, "he"));
  }, [detectedSubjects]);

  const currentWeek = useMemo(() => {
    if (!activeBundle) return [];
    return processWeekSchedule(
      activeBundle.weeks.current,
      activeBundle.bellSchedule,
      settings,
      selectedClass ?? activeBundle.className,
    );
  }, [activeBundle, settings, selectedClass]);

  const nextWeek = useMemo(() => {
    if (!activeBundle) return [];
    return processWeekSchedule(
      activeBundle.weeks.next,
      activeBundle.bellSchedule,
      settings,
      selectedClass ?? activeBundle.className,
    );
  }, [activeBundle, settings, selectedClass]);

  const filteredChanges = useMemo(() => {
    if (!activeBundle) return [];
    return filterChanges(
      activeBundle.changes,
      settings.subjectFilters,
      true,
      activeBundle,
      selectedClass ?? activeBundle.className,
    );
  }, [activeBundle, settings.subjectFilters, selectedClass]);

  const filteredExams = useMemo(() => {
    if (!activeBundle) return [];
    return filterExams(
      activeBundle.exams,
      settings.subjectFilters,
      activeBundle,
      selectedClass ?? activeBundle.className,
    );
  }, [activeBundle, settings.subjectFilters, selectedClass]);

  const filteredEvents = useMemo(() => {
    if (!activeBundle) return [];
    return filterEvents(
      activeBundle.events,
      selectedClass ?? activeBundle.className,
    );
  }, [activeBundle, selectedClass]);

  // Task handlers (strictly local on device)
  const handleAddTask = useCallback(
    (input: {
      text: string;
      targetKind: StudyTaskTargetKind;
      targetKey: string;
      targetLabel: string;
      dueDate?: string;
    }) => {
      setTasks((prev) => {
        const next: StudyTask[] = [
          {
            id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            text: input.text,
            done: false,
            createdAt: new Date().toISOString(),
            targetKind: input.targetKind,
            targetKey: input.targetKey,
            targetLabel: input.targetLabel,
            dueDate: input.dueDate,
          },
          ...prev,
        ];
        saveStudyTasks(next);
        return next;
      });
    },
    [],
  );

  const handleToggleTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      saveStudyTasks(next);
      return next;
    });
  }, []);

  const handleDeleteTask = useCallback((id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveStudyTasks(next);
      return next;
    });
  }, []);

  const handleClearCompletedTasks = useCallback(() => {
    setTasks((prev) => {
      const next = prev.filter((t) => !t.done);
      saveStudyTasks(next);
      return next;
    });
  }, []);

  // Notification Center handlers
  const handleMarkAllNotifsRead = useCallback(() => {
    setNotifHistory((prev) => {
      if (!prev.some((n) => !n.read)) return prev;
      const next = prev.map((n) => ({ ...n, read: true }));
      saveNotificationHistory(next);
      return next;
    });
  }, []);

  const handleClearNotifHistory = useCallback(() => {
    setNotifHistory([]);
    saveNotificationHistory([]);
  }, []);

  const unreadNotifCount = useMemo(
    () => notifHistory.filter((n) => !n.read).length,
    [notifHistory],
  );

  const openTaskCount = useMemo(
    () => tasks.filter((t) => !t.done).length,
    [tasks],
  );

  const handlePickSearchResult = useCallback((res: QuickSearchResult) => {
    if (res.kind === "lesson") {
      setActiveTab("schedule");
      setWeekMode(res.weekMode);
      setSelectedDayIndex(res.dayIndex);
      setDetail({ kind: "block", item: res.block, dayName: res.dayName });
    } else if (res.kind === "exam") {
      setActiveTab("exams");
      setDetail({ kind: "exam", item: res.exam });
    } else if (res.kind === "change") {
      setActiveTab("changes");
      setDetail({ kind: "change", item: res.change });
    } else if (res.kind === "event") {
      setActiveTab("events");
      setDetail({ kind: "event", item: res.event });
    } else if (res.kind === "task") {
      setActiveTab("tasks");
    }
  }, []);

  const handleTestNotification = useCallback(() => {
    return sendSmartTestNotification();
  }, [sendSmartTestNotification]);

  const handleCycleQuickTheme = useCallback(() => {
    updateSettings((prev) => {
      const idx = QUICK_THEME_CYCLE.indexOf(prev.theme);
      const nextTheme = QUICK_THEME_CYCLE[(idx + 1) % QUICK_THEME_CYCLE.length];
      return { ...prev, theme: nextTheme };
    });
  }, [updateSettings]);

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
      applyUiStyleToDocument(freshDefaults.uiStyle);
      applyLargeTextToDocument(freshDefaults.largeText);
      setSettings(freshDefaults);
      setTasks([]);
      setNotifHistory([]);

      pushToast({
        id: `delete-all-data-${Date.now()}`,
        title: "כל הנתונים נמחקו בהצלחה",
        body: pyResult.offline
          ? "הנתונים המקומיים, המשימות, המטמון ומנוי הדפדפן נמחקו ואופסו לברירת המחדל."
          : "כל הנתונים המקומיים, המשימות, המטמון ורישום ההתראות ברקע נמחקו ואופסו לברירת המחדל.",
      });
    } finally {
      setIsDeletingData(false);
    }
  }, [pushToast, suppressAutoSyncOnce]);

  const showInstallBanner = !pwa.isInstalled && !pwa.bannerDismissed;
  const activeThemeMeta = THEME_BY_ID[settings.theme] ?? THEME_BY_ID.notebook;

  const navItems: Array<{
    id: TabId;
    label: string;
    icon: React.ReactNode;
    badge?: number;
    badgeClass?: string;
  }> = [
    { id: "schedule", label: "מערכת", icon: <CalendarIcon size={19} /> },
    {
      id: "changes",
      label: "שינויים",
      icon: <ChangesIcon size={19} />,
      badge: filteredChanges.length,
    },
    {
      id: "exams",
      label: "מבחנים",
      icon: <ExamsIcon size={19} />,
      badge: filteredExams.length,
      badgeClass: "exam-badge",
    },
    {
      id: "tasks",
      label: "משימות",
      icon: <ChecklistIcon size={19} />,
      badge: openTaskCount,
      badgeClass: "task-badge",
    },
    { id: "events", label: "אירועים", icon: <EventsIcon size={19} /> },
  ];

  return (
    <div className="app-shell has-desktop-sidebar sk-paper">
      <SketchyFilterSvg />

      <a href="#main-content" className="skip-link">
        דלג לתוכן הראשי
      </a>

      {/* Sketchbook Desktop Sidebar (shown >= 900px) */}
      <aside className="desktop-sidebar" aria-label="ניווט צדדי">
        <div className="sidebar-brand">
          <span
            className={`brand-icon ${isSyncing ? "is-flying" : ""}`}
            aria-hidden="true"
          >
            <PlaneIcon size={17} />
          </span>
          <div>
            <div className="brand-title">
              <span className="sk-highlight">techniwhen</span>
            </div>
            <div className="sidebar-version" dir="ltr">
              v3.0 Sketchbook
            </div>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-search-btn"
          onClick={() => setSearchOpen(true)}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <SearchIcon size={15} />
            <span>חיפוש מהיר...</span>
          </span>
          <kbd className="sidebar-kbd" dir="ltr">
            Ctrl K
          </kbd>
        </button>

        <nav className="sidebar-nav" aria-label="ניווט ראשי שולחן עבודה">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-nav-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span className="sidebar-nav-leading">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`sidebar-badge ${item.badgeClass ?? ""}`}>
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-theme-pill"
            onClick={handleCycleQuickTheme}
            title="החלפה מהירה בין ערכות Sketchbook (לעוד ערכות פתח הגדרות)"
          >
            <span>{activeThemeMeta.label}</span>
            <span className="sidebar-theme-dots" aria-hidden="true">
              <span style={{ background: activeThemeMeta.swatches[0] }} />
              <span style={{ background: activeThemeMeta.swatches[3] }} />
              <span
                style={{
                  background:
                    activeThemeMeta.markerSwatches?.[2] ?? activeThemeMeta.swatches[2],
                }}
              />
            </span>
          </button>

          <button
            type="button"
            className="sidebar-nav-item"
            onClick={() => setNotifCenterOpen(true)}
          >
            <span className="sidebar-nav-leading">
              <BellIcon size={18} />
              <span>מרכז התראות</span>
            </span>
            {unreadNotifCount > 0 && (
              <span className="sidebar-badge">{unreadNotifCount}</span>
            )}
          </button>

          <button
            type="button"
            className="sidebar-nav-item"
            onClick={() => setSettingsOpen(true)}
          >
            <span className="sidebar-nav-leading">
              <SettingsIcon size={18} />
              <span>הגדרות</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="app-content-col">
        {/* Notebook Sticky Header */}
        <header className="app-header">
          <div className="header-inner">
            <div className="brand-group mobile-brand-only">
              <span
                className={`brand-icon ${isSyncing ? "is-flying" : ""}`}
                aria-hidden="true"
              >
                <PlaneIcon size={16} />
              </span>
              <span className="brand-title">
                <span className="sk-highlight">techniwhen</span>
              </span>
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
                className="icon-btn"
                onClick={() => setSearchOpen(true)}
                aria-label="חיפוש מהיר"
                title="חיפוש מהיר (Ctrl+K)"
              >
                <SearchIcon size={15} />
              </button>

              <button
                type="button"
                className="icon-btn notif-bell-btn"
                onClick={() => setNotifCenterOpen(true)}
                aria-label="מרכז התראות"
                title="מרכז התראות"
              >
                <BellIcon size={15} />
                {unreadNotifCount > 0 && <span className="notif-unread-dot" />}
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
            <div className="empty-state sk-dashed-box">
              <div className="empty-illustration-wrap">
                <EmptyIllustration kind="schedule" size={142} />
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
            <div key={activeTab} className="sk-view-enter">
              {activeTab === "schedule" && (
                <ScheduleView
                  currentWeek={currentWeek}
                  nextWeek={nextWeek}
                  weekMode={weekMode}
                  onWeekModeChange={setWeekMode}
                  selectedDayIndex={selectedDayIndex}
                  onSelectDayIndex={setSelectedDayIndex}
                  lastUpdated={activeBundle?.lastUpdated ?? ""}
                  className={selectedClassName}
                  tasks={tasks}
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
                  events={filteredEvents}
                  tasks={tasks}
                  className={selectedClassName}
                  onSelectExam={(item) => setDetail({ kind: "exam", item })}
                  onSelectEvent={(item) => setDetail({ kind: "event", item })}
                />
              )}

              {activeTab === "tasks" && (
                <TasksView
                  tasks={tasks}
                  exams={filteredExams}
                  subjectOptions={subjectOptionsForTasks}
                  onAddTask={handleAddTask}
                  onToggleTask={handleToggleTask}
                  onDeleteTask={handleDeleteTask}
                  onClearCompleted={handleClearCompletedTasks}
                />
              )}

              {activeTab === "events" && (
                <EventsView
                  events={filteredEvents}
                  messages={activeBundle?.messages ?? []}
                  onSelectEvent={(item) => setDetail({ kind: "event", item })}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Floating Sketchbook Bottom Navigation (mobile < 900px) */}
      <nav className="bottom-nav" aria-label="ניווט ראשי">
        <div className="bottom-nav-inner">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-tab ${activeTab === item.id ? "active" : ""}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span className="nav-tab-icon-wrap">
                {item.icon}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className={`nav-badge ${item.badgeClass ?? ""}`}>
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Modals & Sheets */}
      <DetailSheet
        detail={detail}
        selectedClassName={selectedClassName}
        tasks={tasks}
        onAddTask={handleAddTask}
        onToggleTask={handleToggleTask}
        onDeleteTask={handleDeleteTask}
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

      <QuickSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        currentWeek={currentWeek}
        nextWeek={nextWeek}
        exams={filteredExams}
        changes={filteredChanges}
        events={filteredEvents}
        tasks={tasks}
        onPickResult={handlePickSearchResult}
      />

      <NotificationCenterSheet
        open={notifCenterOpen}
        items={notifHistory}
        onClose={() => setNotifCenterOpen(false)}
        onMarkAllRead={handleMarkAllNotifsRead}
        onClearHistory={handleClearNotifHistory}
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
