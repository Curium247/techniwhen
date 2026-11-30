import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackgroundSyncRecord,
  BackgroundSyncStatus,
  ClassesApiResponse,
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
import { checkAndNotifyUpdates, ToastMessage } from "../lib/notifications";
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

interface UseScheduleSyncResult {
  classes: ClassesApiResponse;
  bundle: ScheduleBundle | null;
  isLoading: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  error: string | null;
  syncInfo: SyncWindowInfo;
  bgStatus: BackgroundSyncStatus;
  isTestingBgSync: boolean;
  manualSync: () => Promise<void>;
  runBackgroundSyncTest: () => Promise<void>;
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
  const [bgStatus, setBgStatus] = useState<BackgroundSyncStatus>(DEFAULT_BG_STATUS);
  const [isTestingBgSync, setIsTestingBgSync] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const classesRef = useRef(classes);
  classesRef.current = classes;
  const bundleRef = useRef(bundle);
  bundleRef.current = bundle;
  const loadedClassesRef = useRef<Set<number>>(new Set());

  // Mirror settings + seen IDs to shared IndexedDB & register/unregister Periodic Background Sync
  useEffect(() => {
    let active = true;
    void (async () => {
      await syncSettingsToBackgroundDb(settings);
      await syncSeenIdsToBackgroundDb(loadSeenChangeIds(), loadNotifiedExamIds());
      const status = await configureBackgroundSync(settings.backgroundSyncEnabled);
      if (active) setBgStatus(status);
    })();
    return () => {
      active = false;
    };
  }, [settings]);

  // Clear OS app badge when user views the app
  useEffect(() => {
    void clearAppBadgeSafe();
  }, []);

  // Fetch classes catalog once in background
  useEffect(() => {
    let active = true;
    fetch("/api/classes")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ClassesApiResponse>;
      })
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
        if (settingsRef.current.backgroundSyncEnabled) {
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
        const url = `/api/schedule?cls=${encodeURIComponent(clsId)}${
          options?.forceRefresh ? "&fresh=1" : ""
        }`;
        const res = await fetch(url, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) {
          throw new Error(`שגיאת שרת (${res.status})`);
        }
        const data = (await res.json()) as ScheduleBundle;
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

        if (options?.source === "worker-timer" || options?.source === "visibility") {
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
        if (settingsRef.current.backgroundSyncEnabled) {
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
      const bgBundle = await loadBackgroundBundle(clsId);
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
      if (!data || data.type !== "BG_SYNC_COMPLETE") return;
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
      if (settingsRef.current.backgroundSyncEnabled) {
        void registerOfflineRetrySync();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      void clearAppBadgeSafe();
      void loadLastBackgroundRecord().then((rec) => {
        if (rec) setBgStatus((prev) => ({ ...prev, lastRecord: rec }));
      });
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
  }, [fetchSchedule]);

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

  const runBackgroundSyncTest = useCallback(async () => {
    setIsTestingBgSync(true);
    try {
      await syncSettingsToBackgroundDb(settingsRef.current);
      const record = await triggerSwBackgroundSync(true);
      const status = await configureBackgroundSync(settingsRef.current.backgroundSyncEnabled);
      setBgStatus({ ...status, lastRecord: record ?? status.lastRecord });

      if (record && record.status === "ok") {
        onToast({
          id: `bg-test-ok-${Date.now()}`,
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
            : "ודא שהדף נטען עם Service Worker פעיל ונסה שוב.",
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
    isTestingBgSync,
    manualSync,
    runBackgroundSyncTest,
  };
}
