import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackgroundSyncRecord,
  BackgroundSyncStatus,
  ClassesApiResponse,
  PythonPushStatus,
  ScheduleBundle,
  SyncWindowInfo,
  UserSettings,
} from "../../shared/types";
import {
  filterChanges,
  filterExams,
  getNextSyncInfo,
  shouldCatchUpOnResume,
} from "../../shared/scheduleEngine";
import {
  loadCachedBundle,
  loadCachedClasses,
  loadNotifiedExamIds,
  loadSeenChangeIds,
  saveCachedBundle,
  saveCachedClasses,
} from "../lib/storage";
import {
  checkAndNotifyUpdates,
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  ToastMessage,
} from "../lib/notifications";
import {
  BG_CHANNEL_NAME,
  clearAppBadgeSafe,
  configureBackgroundSync,
  createBackgroundTimerWorker,
  loadBackgroundBundle,
  loadLastBackgroundRecord,
  registerOfflineRetrySync,
  saveBackgroundRecord,
  syncSeenIdsToBackgroundDb,
  syncSettingsToBackgroundDb,
  triggerSwBackgroundSync,
} from "../lib/backgroundSync";
import {
  DEFAULT_PYTHON_PUSH_STATUS,
  ensurePushSubscribed,
  fetchPythonPushStatus,
  syncSettingsToPython,
  triggerPythonCheckNow,
  triggerPythonTestNotification,
} from "../lib/pushClient";
import {
  isNativeApp,
  nativeBuildBundle,
  nativeFetchClasses,
  nativeScheduleBackground,
  nativeSeedBundle,
} from "../lib/native";

const NATIVE_BG_STATUS: BackgroundSyncStatus = {
  supported: true,
  periodicSupported: true,
  periodicRegistered: true,
  oneShotSupported: true,
  swActive: false,
  modeLabelHe: "ריצה ברקע של אנדרואיד",
  modeDetailHe: "האפליקציה בודקת עדכונים ברקע גם כשהיא סגורה",
  lastRecord: null,
};

/** Android: build the bundle on-device; with no cached copy, fall back to the seed bundle. */
async function loadNativeBundle(clsId: number, hasCache: boolean): Promise<ScheduleBundle> {
  try {
    return await nativeBuildBundle(clsId);
  } catch (err) {
    if (hasCache) throw err;
    return nativeSeedBundle(clsId);
  }
}

interface UseScheduleSyncResult {
  classes: ClassesApiResponse;
  bundle: ScheduleBundle | null;
  isLoading: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  error: string | null;
  syncInfo: SyncWindowInfo;
  bgStatus: BackgroundSyncStatus;
  pythonPushStatus: PythonPushStatus;
  isTestingBgSync: boolean;
  isSubscribingPush: boolean;
  isSendingTestNotif: boolean;
  manualSync: () => Promise<void>;
  runBackgroundSyncTest: () => Promise<void>;
  refreshPythonPushStatus: () => Promise<PythonPushStatus>;
  enablePythonPush: () => Promise<NotificationPermission | "unsupported">;
  sendSmartTestNotification: () => Promise<NotificationPermission | "unsupported">;
  suppressAutoSyncOnce: () => void;
}

const DEFAULT_BG_STATUS: BackgroundSyncStatus = {
  supported: false,
  periodicSupported: false,
  periodicRegistered: false,
  oneShotSupported: false,
  swActive: false,
  modeLabelHe: "מאתחל ריצה ברקע...",
  modeDetailHe: "מתחבר ל-Service Worker...",
  lastRecord: null,
};

export function useScheduleSync(
  settings: UserSettings,
  onToast: (msg: ToastMessage) => void
): UseScheduleSyncResult {
  const [classes, setClasses] = useState<ClassesApiResponse>(() => loadCachedClasses());
  const [bundle, setBundle] = useState<ScheduleBundle | null>(() =>
    loadCachedBundle(settings.selectedClsId)
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => loadCachedBundle(settings.selectedClsId) === null
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [error, setError] = useState<string | null>(null);
  const [syncInfo, setSyncInfo] = useState<SyncWindowInfo>(() => getNextSyncInfo(new Date()));
  const [bgStatus, setBgStatus] = useState<BackgroundSyncStatus>(
    isNativeApp() ? NATIVE_BG_STATUS : DEFAULT_BG_STATUS
  );
  const [pythonPushStatus, setPythonPushStatus] = useState<PythonPushStatus>(
    DEFAULT_PYTHON_PUSH_STATUS
  );
  const [isTestingBgSync, setIsTestingBgSync] = useState(false);
  const [isSubscribingPush, setIsSubscribingPush] = useState(false);
  const [isSendingTestNotif, setIsSendingTestNotif] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const classesRef = useRef(classes);
  classesRef.current = classes;
  const bundleRef = useRef(bundle);
  bundleRef.current = bundle;
  const loadedClassesRef = useRef<Set<number>>(new Set());
  const skipNextSyncRef = useRef(false);

  const suppressAutoSyncOnce = useCallback(() => {
    skipNextSyncRef.current = true;
    setPythonPushStatus(DEFAULT_PYTHON_PUSH_STATUS);
  }, []);

  const refreshPythonPushStatus = useCallback(async (): Promise<PythonPushStatus> => {
    if (isNativeApp()) return DEFAULT_PYTHON_PUSH_STATUS;
    const pyStatus = await fetchPythonPushStatus();
    setPythonPushStatus(pyStatus);
    return pyStatus;
  }, []);

  // Mirror settings + seen IDs to shared IndexedDB, register Periodic Background Sync,
  // and keep Python Background Notifier synced + subscribed when permitted.
  useEffect(() => {
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    if (isNativeApp()) {
      // Android: (re)schedule the native background job with the same sync windows
      nativeScheduleBackground(
        settings.backgroundSyncEnabled,
        getNextSyncInfo(new Date()).msUntilNextSync
      );
      return;
    }
    let active = true;
    void (async () => {
      await syncSettingsToBackgroundDb(settings);
      await syncSeenIdsToBackgroundDb(loadSeenChangeIds(), loadNotifiedExamIds());
      const [status] = await Promise.all([
        configureBackgroundSync(settings.backgroundSyncEnabled),
        syncSettingsToPython(settings),
      ]);
      if (active) setBgStatus(status);

      const wantsPush =
        settings.backgroundSyncEnabled &&
        (settings.notifyChanges || settings.notifyExamsWeek);
      if (wantsPush && getNotificationPermission() === "granted") {
        await ensurePushSubscribed(settings, { requestPermission: false });
      }

      const pyStatus = await fetchPythonPushStatus();
      if (active) setPythonPushStatus(pyStatus);
    })();
    return () => {
      active = false;
    };
  }, [settings]);

  // Clear OS app badge when user views the app
  useEffect(() => {
    if (!isNativeApp()) void clearAppBadgeSafe();
  }, []);

  // Fetch classes catalog once in background
  useEffect(() => {
    let active = true;
    const classesPromise: Promise<ClassesApiResponse> = isNativeApp()
      ? nativeFetchClasses()
      : fetch("/api/classes").then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json() as Promise<ClassesApiResponse>;
        });
    classesPromise
      .then((data) => {
        if (!active || !data?.grades9To12?.length) return;
        setClasses(data);
        saveCachedClasses(data);
      })
      .catch(() => {
        // Silently keep cached/fallback classes
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchSchedule = useCallback(
    async (
      clsId: number,
      options?: {
        silent?: boolean;
        forceRefresh?: boolean;
        source?: BackgroundSyncRecord["source"];
      }
    ) => {
      const cached = loadCachedBundle(clsId);
      const isFirstLoadForClass = !loadedClassesRef.current.has(clsId) && !cached;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
        if (settingsRef.current.backgroundSyncEnabled && !isNativeApp()) {
          void registerOfflineRetrySync();
        }
        if (cached) {
          setBundle(cached);
          setIsLoading(false);
          setError(null);
        } else {
          setIsLoading(false);
          setError("אין חיבור לאינטרנט ואין מערכת שמורה לכיתה זו עדיין.");
        }
        return;
      }

      setIsSyncing(true);
      if (!cached) setIsLoading(true);
      setError(null);

      try {
        let data: ScheduleBundle;
        if (isNativeApp()) {
          data = await loadNativeBundle(clsId, cached !== null);
        } else {
          const url = `/api/schedule?cls=${encodeURIComponent(clsId)}${
            options?.forceRefresh ? "&fresh=1" : ""
          }`;
          const res = await fetch(url, {
            headers: { Accept: "application/json" },
          });
          if (!res.ok) {
            throw new Error(`שגיאת שרת (${res.status})`);
          }
          data = (await res.json()) as ScheduleBundle;
        }
        // Guard against stale or mismatched class response
        if (settingsRef.current.selectedClsId !== clsId || data.cls !== clsId) return;

        setBundle(data);
        saveCachedBundle(clsId, data);
        setIsOnline(true);
        setError(null);
        loadedClassesRef.current.add(clsId);

        const curSettings = settingsRef.current;
        const selectedClass =
          classesRef.current.all.find((c) => c.cls === clsId) ?? data.className;
        const filteredChanges = filterChanges(
          data.changes,
          curSettings.subjectFilters,
          curSettings.combineConsecutive,
          data,
          selectedClass
        );
        const filteredExams = filterExams(
          data.exams,
          curSettings.subjectFilters,
          data,
          selectedClass
        );

        await checkAndNotifyUpdates(
          filteredChanges,
          filteredExams,
          curSettings,
          isFirstLoadForClass,
          onToast
        );

        if (
          !isNativeApp() &&
          (options?.source === "worker-timer" || options?.source === "visibility")
        ) {
          const rec: BackgroundSyncRecord = {
            timestamp: new Date().toISOString(),
            status: "ok",
            clsId,
            newChangesCount: 0,
            newExamsCount: 0,
            lastUpdated: data.lastUpdated,
            source: options.source,
          };
          await saveBackgroundRecord(rec);
          setBgStatus((prev) => ({ ...prev, lastRecord: rec }));
        }
      } catch (err) {
        if (settingsRef.current.selectedClsId !== clsId) return;
        if (settingsRef.current.backgroundSyncEnabled && !isNativeApp()) {
          void registerOfflineRetrySync();
        }
        const msg = err instanceof Error ? err.message : "שגיאה בטעינת הנתונים";
        if (cached) {
          setBundle(cached);
          setError(null);
          if (!options?.silent) {
            onToast({
              id: `offline-fallback-${Date.now()}`,
              title: "מוצגת הגרסה השמורה במכשיר",
              body: "לא ניתן היה להתחבר לשרת כרגע — יסונכרן ברקע כשיחזור החיבור.",
            });
          }
        } else {
          setError(msg);
        }
      } finally {
        setIsSyncing(false);
        setIsLoading(false);
        setSyncInfo(getNextSyncInfo(new Date()));
      }
    },
    [onToast]
  );

  // Hydrate cached bundle (preferring fresher SW background bundle from IndexedDB if available), then fetch
  useEffect(() => {
    let active = true;
    const clsId = settings.selectedClsId;
    const localCached = loadCachedBundle(clsId);
    setBundle(localCached);
    setIsLoading(localCached === null);

    void (async () => {
      const bgBundle = isNativeApp() ? null : await loadBackgroundBundle(clsId);
      if (active && bgBundle && bgBundle.cls === clsId) {
        const localTime = localCached?.fetchedAt ? Date.parse(localCached.fetchedAt) : 0;
        const bgTime = bgBundle.fetchedAt ? Date.parse(bgBundle.fetchedAt) : 0;
        if (!localCached || bgTime > localTime) {
          setBundle(bgBundle);
          saveCachedBundle(clsId, bgBundle);
          setIsLoading(false);
        }
      }
      if (active) {
        void fetchSchedule(clsId, { silent: true });
      }
    })();

    return () => {
      active = false;
    };
  }, [settings.selectedClsId, fetchSchedule]);

  // Listen for Service Worker BG_SYNC_COMPLETE messages (BroadcastChannel + SW message)
  useEffect(() => {
    const handleBgMessage = (data: {
      type?: string;
      record?: BackgroundSyncRecord;
      bundle?: ScheduleBundle;
    }) => {
      if (!data || data.type !== "BG_SYNC_COMPLETE" || isNativeApp()) return;
      if (data.record) {
        setBgStatus((prev) => ({ ...prev, swActive: true, lastRecord: data.record ?? prev.lastRecord }));
      }
      if (data.bundle && data.bundle.cls === settingsRef.current.selectedClsId) {
        setBundle(data.bundle);
        saveCachedBundle(data.bundle.cls, data.bundle);
        setIsLoading(false);
        setError(null);
      }
    };

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel(BG_CHANNEL_NAME);
        bc.onmessage = (event) => handleBgMessage(event.data);
      }
    } catch {
      bc = null;
    }

    const onSwMessage = (event: MessageEvent) => handleBgMessage(event.data);
    const onControllerChange = () => {
      void configureBackgroundSync(settingsRef.current.backgroundSyncEnabled).then((st) => {
        setBgStatus(st);
      });
    };
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    }

    return () => {
      bc?.close();
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
    };
  }, []);

  // Listen for online/offline transitions + visibility resume catch-up
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void fetchSchedule(settingsRef.current.selectedClsId, {
        silent: true,
        forceRefresh: true,
      });
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (settingsRef.current.backgroundSyncEnabled && !isNativeApp()) {
        void registerOfflineRetrySync();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (isNativeApp()) {
        // Pick up a fresher bundle written by the Android background job
        const clsId = settingsRef.current.selectedClsId;
        const stored = loadCachedBundle(clsId);
        const current = bundleRef.current;
        if (
          stored &&
          (!current ||
            current.cls !== clsId ||
            Date.parse(stored.fetchedAt) > Date.parse(current.fetchedAt))
        ) {
          setBundle(stored);
          setIsLoading(false);
        }
      } else {
        void clearAppBadgeSafe();
        void loadLastBackgroundRecord().then((rec) => {
          if (rec) setBgStatus((prev) => ({ ...prev, lastRecord: rec }));
        });
        void refreshPythonPushStatus();
      }
      if (!settingsRef.current.backgroundSyncEnabled) return;
      const lastFetched = bundleRef.current?.fetchedAt;
      if (navigator.onLine && shouldCatchUpOnResume(lastFetched, new Date())) {
        void fetchSchedule(settingsRef.current.selectedClsId, {
          silent: true,
          forceRefresh: true,
          source: "visibility",
        });
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchSchedule, refreshPythonPushStatus]);

  // Dedicated Web Worker timer for accurate 06:00–17:00 (every 30 min) + 22:00 sync even in background tabs
  useEffect(() => {
    let cancelled = false;

    const scheduleNext = () => {
      const info = getNextSyncInfo(new Date());
      setSyncInfo(info);
      if (!settingsRef.current.backgroundSyncEnabled) return;
      const delay = Math.max(5_000, Math.min(info.msUntilNextSync + 1500, 12 * 60 * 60 * 1000));
      workerTimer.schedule(delay);
    };

    const workerTimer = createBackgroundTimerWorker(() => {
      if (cancelled) return;
      if (settingsRef.current.backgroundSyncEnabled && navigator.onLine) {
        void fetchSchedule(settingsRef.current.selectedClsId, {
          silent: true,
          forceRefresh: true,
          source: "worker-timer",
        }).finally(() => {
          if (!cancelled) scheduleNext();
        });
      } else if (!cancelled) {
        scheduleNext();
      }
    });

    scheduleNext();

    const uiTick = window.setInterval(() => {
      setSyncInfo(getNextSyncInfo(new Date()));
    }, 60_000);

    return () => {
      cancelled = true;
      workerTimer.dispose();
      window.clearInterval(uiTick);
    };
  }, [fetchSchedule, settings.backgroundSyncEnabled]);

  const manualSync = useCallback(async () => {
    await fetchSchedule(settingsRef.current.selectedClsId, {
      silent: false,
      forceRefresh: true,
    });
  }, [fetchSchedule]);

  const enablePythonPush = useCallback(async (): Promise<
    NotificationPermission | "unsupported"
  > => {
    setIsSubscribingPush(true);
    try {
      const result = await ensurePushSubscribed(settingsRef.current, {
        requestPermission: true,
      });
      const pyStatus = await fetchPythonPushStatus();
      setPythonPushStatus(pyStatus);

      if (result.ok && result.subscribed) {
        onToast({
          id: `push-sub-ok-${Date.now()}`,
          title: "התראות רקע (Web Push) הופעלו",
          body: "הדפדפן רשום לשירות ה-Python — תקבל התראות גם כשהטאב סגור.",
        });
      } else if (result.offline) {
        onToast({
          id: `push-sub-offline-${Date.now()}`,
          title: "שירות ה-Python אינו מחובר כרגע",
          body:
            result.permission === "granted"
              ? "הרשאת הדפדפן אושרה. הפעל את שירות ה-Python ברקע לחיבור אוטומטי."
              : result.error ?? "הפעל את שירות ה-Python ברקע ונסה שוב.",
        });
      } else {
        onToast({
          id: `push-sub-fail-${Date.now()}`,
          title: "לא ניתן היה להפעיל Web Push",
          body: result.error ?? "בדוק את הרשאות הדפדפן ונסה שוב.",
        });
      }
      return result.permission;
    } finally {
      setIsSubscribingPush(false);
    }
  }, [onToast]);

  const sendSmartTestNotification = useCallback(async (): Promise<
    NotificationPermission | "unsupported"
  > => {
    setIsSendingTestNotif(true);
    try {
      if (isNativeApp()) {
        await sendTestNotification(onToast);
        return getNotificationPermission();
      }
      let perm = getNotificationPermission();
      if (perm === "default") {
        perm = await requestNotificationPermission();
      }

      await syncSettingsToPython(settingsRef.current, { immediate: true });
      if (perm === "granted") {
        await ensurePushSubscribed(settingsRef.current, { requestPermission: false });
      }

      const pyResult = await triggerPythonTestNotification();
      const pyStatus = await fetchPythonPushStatus();
      setPythonPushStatus(pyStatus);

      if (
        pyResult.ok &&
        !pyResult.offline &&
        ((pyResult.webPushSent ?? 0) > 0 || pyResult.desktopToastSent)
      ) {
        onToast({
          id: `py-test-ok-${Date.now()}`,
          title: "התראת בדיקה נשלחה",
          body:
            perm === "granted"
              ? "התראות הדפדפן פעילות — תקבל עדכון על ביטולים, החלפות ומבחנים קרובים."
              : "התראת הבדיקה נשלחה בהצלחה.",
        });
        return getNotificationPermission();
      }

      // Clean fallback to local browser notification if background push service is not connected
      await sendTestNotification(onToast);
      return getNotificationPermission();
    } finally {
      setIsSendingTestNotif(false);
    }
  }, [onToast]);

  const runBackgroundSyncTest = useCallback(async () => {
    setIsTestingBgSync(true);
    try {
      await Promise.all([
        syncSettingsToBackgroundDb(settingsRef.current),
        syncSettingsToPython(settingsRef.current, { immediate: true }),
      ]);

      const [pyResult, record] = await Promise.all([
        triggerPythonCheckNow(),
        triggerSwBackgroundSync(true),
      ]);

      const [status, pyStatus] = await Promise.all([
        configureBackgroundSync(settingsRef.current.backgroundSyncEnabled),
        fetchPythonPushStatus(),
      ]);
      setBgStatus({ ...status, lastRecord: record ?? status.lastRecord });
      setPythonPushStatus(pyStatus);

      const pyOk = Boolean(pyResult.ok && !pyResult.offline);
      const swOk = Boolean(record && record.status === "ok");

      if (pyOk && swOk) {
        const updatedLabel = pyResult.lastUpdated || record?.lastUpdated;
        onToast({
          id: `bg-test-both-ok-${Date.now()}`,
          title: "סנכרון רקע (Python + Service Worker) הצליח",
          body: updatedLabel
            ? `שני השירותים מסונכרנים • מעודכן ל-${updatedLabel}`
            : "בדיקת הרקע הושלמה בהצלחה בשני השירותים.",
        });
      } else if (pyOk) {
        onToast({
          id: `bg-test-py-ok-${Date.now()}`,
          title: "סנכרון שירות ה-Python הצליח",
          body: pyResult.lastUpdated
            ? `נבדק בהצלחה ברקע • מעודכן ל-${pyResult.lastUpdated}`
            : "שירות ה-Python בדק את המערכת בהצלחה.",
        });
      } else if (swOk && record) {
        onToast({
          id: `bg-test-sw-ok-${Date.now()}`,
          title: "סנכרון רקע (Service Worker) הצליח",
          body: record.lastUpdated
            ? `נשלף ברקע בהצלחה • מעודכן ל-${record.lastUpdated}`
            : "המערכת עודכנה ברקע בהצלחה.",
        });
      } else {
        onToast({
          id: `bg-test-fail-${Date.now()}`,
          title: "לא ניתן היה להריץ סנכרון רקע כרגע",
          body: record?.reason
            ? `סיבה: ${record.reason}`
            : pyResult.error
            ? `סיבה: ${pyResult.error}`
            : "ודא שהדף נטען עם Service Worker פעיל או ששירות ה-Python רץ.",
        });
      }
    } finally {
      setIsTestingBgSync(false);
    }
  }, [onToast]);

  return {
    classes,
    bundle,
    isLoading,
    isSyncing,
    isOnline,
    error,
    syncInfo,
    bgStatus,
    pythonPushStatus,
    isTestingBgSync,
    isSubscribingPush,
    isSendingTestNotif,
    manualSync,
    runBackgroundSyncTest,
    refreshPythonPushStatus,
    enablePythonPush,
    sendSmartTestNotification,
    suppressAutoSyncOnce,
  };
}
