import {
  BackgroundSyncRecord,
  BackgroundSyncStatus,
  ScheduleBundle,
  UserSettings,
} from "../../shared/types";

const IDB_NAME = "techniwhen-bg-db";
const IDB_VERSION = 1;
const IDB_STORE = "state";

export const PERIODIC_SYNC_TAG = "techniwhen-schedule-sync";
export const ONESHOT_SYNC_TAG = "techniwhen-retry-sync";
export const BG_CHANNEL_NAME = "techniwhen-bg";
const THIRTY_MINUTES_MS = 30 * 60 * 1000;

interface PeriodicSyncManagerLike {
  register(tag: string, options?: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
  getTags(): Promise<string[]>;
}

interface SyncManagerLike {
  register(tag: string): Promise<void>;
}

interface ExtendedSWRegistration extends ServiceWorkerRegistration {
  periodicSync?: PeriodicSyncManagerLike;
  sync?: SyncManagerLike;
}

function openBgDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IDB open failed"));
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await openBgDb();
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch {
    return undefined;
  }
}

async function idbSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await openBgDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error("IDB abort"));
      };
    });
  } catch {
    // Best-effort sync to IndexedDB
  }
}

export async function syncSettingsToBackgroundDb(settings: UserSettings): Promise<void> {
  await idbSet("settings", settings);
}

export async function syncSeenIdsToBackgroundDb(
  seenChangeIds: Set<string>,
  notifiedExamIds: Set<string>,
): Promise<void> {
  await Promise.all([
    idbSet("seenChangeIds", Array.from(seenChangeIds).slice(-200)),
    idbSet("notifiedExamIds", Array.from(notifiedExamIds).slice(-200)),
  ]);
}

export async function loadBackgroundBundle(clsId: number): Promise<ScheduleBundle | null> {
  const data = await idbGet<ScheduleBundle>(`bundle_${clsId}`);
  if (!data || data.cls !== clsId) return null;
  return data;
}

export async function loadLastBackgroundRecord(): Promise<BackgroundSyncRecord | null> {
  const rec = await idbGet<BackgroundSyncRecord>("lastBgSync");
  return rec ?? null;
}

export async function saveBackgroundRecord(record: BackgroundSyncRecord): Promise<void> {
  await idbSet("lastBgSync", record);
}

export async function clearAppBadgeSafe(): Promise<void> {
  try {
    const nav = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
    if (typeof nav.clearAppBadge === "function") {
      await nav.clearAppBadge();
    }
  } catch {
    // Unsupported
  }
}

async function getReadyRegistration(): Promise<ExtendedSWRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) {
      return (await navigator.serviceWorker.ready) as ExtendedSWRegistration;
    }
    await navigator.serviceWorker.register("/sw.js");
    return (await navigator.serviceWorker.ready) as ExtendedSWRegistration;
  } catch {
    return null;
  }
}

/**
 * Registers or unregisters Periodic Background Sync (30-min cadence when installed in Chrome/Edge)
 * and reports the live background capability status for the current browser.
 */
export async function configureBackgroundSync(
  enabled: boolean,
): Promise<BackgroundSyncStatus> {
  const lastRecord = await loadLastBackgroundRecord();
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return {
      supported: false,
      periodicSupported: false,
      periodicRegistered: false,
      oneShotSupported: false,
      swActive: false,
      modeLabelHe: "לא נתמך בדפדפן זה",
      modeDetailHe: "הסנכרון פועל כשהאפליקציה פתוחה בלבד.",
      lastRecord,
    };
  }

  const reg = await getReadyRegistration();
  const swActive = Boolean(reg?.active);
  const periodicSupported = Boolean(reg && "periodicSync" in reg && reg.periodicSync);
  const oneShotSupported = Boolean(reg && "sync" in reg && reg.sync);
  let periodicRegistered = false;

  if (reg?.periodicSync) {
    try {
      if (enabled) {
        let permState: PermissionState | "unknown" = "unknown";
        if ("permissions" in navigator && typeof navigator.permissions.query === "function") {
          try {
            const status = await navigator.permissions.query({
              name: "periodic-background-sync" as PermissionName,
            });
            permState = status.state;
          } catch {
            permState = "unknown";
          }
        }

        if (permState !== "denied") {
          await reg.periodicSync.register(PERIODIC_SYNC_TAG, {
            minInterval: THIRTY_MINUTES_MS,
          });
        }
        const tags = await reg.periodicSync.getTags();
        periodicRegistered = tags.includes(PERIODIC_SYNC_TAG);
      } else {
        await reg.periodicSync.unregister(PERIODIC_SYNC_TAG);
        periodicRegistered = false;
      }
    } catch {
      // Browser requires PWA install / site engagement before granting periodicSync
      try {
        const tags = await reg.periodicSync.getTags();
        periodicRegistered = enabled && tags.includes(PERIODIC_SYNC_TAG);
      } catch {
        periodicRegistered = false;
      }
    }
  }

  if (!enabled) {
    return {
      supported: swActive,
      periodicSupported,
      periodicRegistered: false,
      oneShotSupported,
      swActive,
      modeLabelHe: "ריצה ברקע כבויה",
      modeDetailHe: "האפליקציה תסנכרן רק כשתיפתח מחדש או בלחיצה ידנית.",
      lastRecord,
    };
  }

  if (periodicRegistered) {
    return {
      supported: true,
      periodicSupported,
      periodicRegistered: true,
      oneShotSupported,
      swActive,
      modeLabelHe: "פעיל ברקע (Periodic Sync)",
      modeDetailHe:
        "מתעדכן ברקע דרך ה-Service Worker גם כשהאפליקציה סגורה (06:00–17:00 כל 30 דק' + 22:00).",
      lastRecord,
    };
  }

  if (swActive) {
    return {
      supported: true,
      periodicSupported,
      periodicRegistered: false,
      oneShotSupported,
      swActive: true,
      modeLabelHe: "פעיל ברקע (טאב ממוזער + חזרה מאופליין)",
      modeDetailHe: periodicSupported
        ? "רץ ברקע באמצעות Web Worker + Service Worker. התקנת האפליקציה למסך הבית מפעילה גם סנכרון כשהאפליקציה סגורה לגמרי."
        : "רץ ברקע באמצעות Web Worker + Service Worker ומעדכן אוטומטית בחזרה מאופליין ובפתיחה מחדש.",
      lastRecord,
    };
  }

  return {
    supported: false,
    periodicSupported,
    periodicRegistered: false,
    oneShotSupported,
    swActive: false,
    modeLabelHe: "מאתחל Service Worker...",
    modeDetailHe: "רענן את הדף פעם אחת כדי להפעיל סנכרון רקע מלא.",
    lastRecord,
  };
}

/**
 * Registers a one-off Background Sync retry tag when an offline fetch fails,
 * so the browser wakes the Service Worker automatically once connectivity returns.
 */
export async function registerOfflineRetrySync(): Promise<boolean> {
  const reg = await getReadyRegistration();
  if (!reg?.sync) return false;
  try {
    await reg.sync.register(ONESHOT_SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}

/**
 * Triggers an immediate Service Worker background sync cycle and awaits its result.
 */
export async function triggerSwBackgroundSync(
  force = true,
): Promise<BackgroundSyncRecord | null> {
  const reg = await getReadyRegistration();
  const target = reg?.active || navigator.serviceWorker?.controller;
  if (!target) return null;

  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timeoutId = window.setTimeout(() => resolve(null), 12_000);

    channel.port1.onmessage = (event) => {
      window.clearTimeout(timeoutId);
      const rec = event.data?.record as BackgroundSyncRecord | undefined;
      resolve(rec ?? null);
    };

    try {
      target.postMessage(
        { type: "TRIGGER_BG_SYNC", source: "manual", force },
        [channel.port2],
      );
    } catch {
      window.clearTimeout(timeoutId);
      resolve(null);
    }
  });
}

/**
 * Creates a dedicated lightweight Web Worker timer so scheduled syncs fire accurately
 * even when the browser tab is minimized/backgrounded (avoids main-thread setTimeout throttling).
 */
export function createBackgroundTimerWorker(onTick: () => void): {
  schedule: (delayMs: number) => void;
  dispose: () => void;
} {
  if (typeof Worker === "undefined" || typeof Blob === "undefined") {
    let fallbackTimer: number | undefined;
    return {
      schedule(delayMs: number) {
        if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
        fallbackTimer = window.setTimeout(onTick, delayMs);
      },
      dispose() {
        if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      },
    };
  }

  let worker: Worker | null = null;
  let blobUrl: string | null = null;
  let fallbackTimer: number | undefined;

  try {
    const code = `
      let timer = null;
      self.onmessage = function(e) {
        if (e.data && e.data.type === 'SCHEDULE') {
          if (timer !== null) clearTimeout(timer);
          timer = setTimeout(function() {
            timer = null;
            self.postMessage({ type: 'TICK' });
          }, Math.max(1000, Number(e.data.delayMs) || 30000));
        } else if (e.data && e.data.type === 'CANCEL') {
          if (timer !== null) clearTimeout(timer);
          timer = null;
        }
      };
    `;
    const blob = new Blob([code], { type: "application/javascript" });
    blobUrl = URL.createObjectURL(blob);
    worker = new Worker(blobUrl);
    worker.onmessage = (e) => {
      if (e.data?.type === "TICK") {
        onTick();
      }
    };
    worker.onerror = () => {
      // Fallback safely if CSP blocks blob worker
      worker?.terminate();
      worker = null;
    };
  } catch {
    worker = null;
  }

  return {
    schedule(delayMs: number) {
      if (worker) {
        worker.postMessage({ type: "SCHEDULE", delayMs });
      } else {
        if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
        fallbackTimer = window.setTimeout(onTick, delayMs);
      }
    },
    dispose() {
      if (worker) {
        worker.postMessage({ type: "CANCEL" });
        worker.terminate();
        worker = null;
      }
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        blobUrl = null;
      }
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
    },
  };
}
