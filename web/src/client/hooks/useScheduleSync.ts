import { useCallback, useEffect, useRef, useState } from "react";
import {
  ClassesApiResponse,
  ScheduleBundle,
  SyncWindowInfo,
  UserSettings,
} from "../../shared/types";
import {
  filterChanges,
  filterExams,
  getNextSyncInfo,
} from "../../shared/scheduleEngine";
import {
  loadCachedBundle,
  loadCachedClasses,
  saveCachedBundle,
  saveCachedClasses,
} from "../lib/storage";
import { checkAndNotifyUpdates, ToastMessage } from "../lib/notifications";

interface UseScheduleSyncResult {
  classes: ClassesApiResponse;
  bundle: ScheduleBundle | null;
  isLoading: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  error: string | null;
  syncInfo: SyncWindowInfo;
  manualSync: () => Promise<void>;
}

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

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const classesRef = useRef(classes);
  classesRef.current = classes;
  const loadedClassesRef = useRef<Set<number>>(new Set());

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
    async (clsId: number, options?: { silent?: boolean; forceRefresh?: boolean }) => {
      const cached = loadCachedBundle(clsId);
      const isFirstLoadForClass = !loadedClassesRef.current.has(clsId) && !cached;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOnline(false);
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
          curSettings.combineConsecutive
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
      } catch (err) {
        if (settingsRef.current.selectedClsId !== clsId) return;
        const msg = err instanceof Error ? err.message : "שגיאה בטעינת הנתונים";
        if (cached) {
          setBundle(cached);
          setError(null);
          if (!options?.silent) {
            onToast({
              id: `offline-fallback-${Date.now()}`,
              title: "מוצגת הגרסה השמורה במכשיר",
              body: "לא ניתן היה להתחבר לשרת כרגע.",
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

  // Immediately hydrate cached bundle on class change, then fetch fresh
  useEffect(() => {
    const cached = loadCachedBundle(settings.selectedClsId);
    setBundle(cached);
    setIsLoading(cached === null);
    void fetchSchedule(settings.selectedClsId, { silent: true });
  }, [settings.selectedClsId, fetchSchedule]);

  // Listen for online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void fetchSchedule(settingsRef.current.selectedClsId, { silent: true });
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [fetchSchedule]);

  // Battery-saving scheduled auto-sync: strictly 06:00–17:00 every 30 min + once at 22:00
  useEffect(() => {
    let timerId: number | undefined;
    let cancelled = false;

    const scheduleNext = () => {
      const info = getNextSyncInfo(new Date());
      setSyncInfo(info);
      // Add 1.5s buffer past boundary so we cleanly land in the next slot
      const delay = Math.max(5_000, Math.min(info.msUntilNextSync + 1500, 12 * 60 * 60 * 1000));
      timerId = window.setTimeout(async () => {
        if (cancelled) return;
        if (navigator.onLine) {
          await fetchSchedule(settingsRef.current.selectedClsId, { silent: true });
        }
        if (!cancelled) scheduleNext();
      }, delay);
    };

    scheduleNext();

    // Lightweight UI clock refresh for next-sync display every 60s (no network!)
    const uiTick = window.setInterval(() => {
      setSyncInfo(getNextSyncInfo(new Date()));
    }, 60_000);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      window.clearInterval(uiTick);
    };
  }, [fetchSchedule]);

  const manualSync = useCallback(async () => {
    await fetchSchedule(settingsRef.current.selectedClsId, {
      silent: false,
      forceRefresh: true,
    });
  }, [fetchSchedule]);

  return {
    classes,
    bundle,
    isLoading,
    isSyncing,
    isOnline,
    error,
    syncInfo,
    manualSync,
  };
}
