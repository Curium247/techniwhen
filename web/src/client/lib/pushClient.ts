import {
  PythonCheckNowResult,
  PythonDeleteDataResult,
  PythonPushStatus,
  PythonTestNotificationResult,
  UserSettings,
} from "../../shared/types";

const CLIENT_ID_STORAGE_KEY = "techniwhen_client_id_v1";

export const DEFAULT_PYTHON_PUSH_STATUS: PythonPushStatus = {
  connected: false,
  running: false,
  desktopToastEnabled: false,
  subscriptionCount: 0,
  browserSubscribed: false,
  syncedClsId: null,
  nextSyncLabel: null,
  lastSyncAt: null,
  lastStatus: null,
  lastError: null,
  recentNotifications: [],
};

export interface EnsurePushResult {
  ok: boolean;
  subscribed: boolean;
  permission: NotificationPermission | "unsupported";
  subscriptionCount?: number;
  offline?: boolean;
  error?: string;
}

export function getExistingClientId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    return existing && existing.trim().length > 0 ? existing.trim() : null;
  } catch {
    return null;
  }
}

export function getOrCreateClientId(): string {
  if (typeof window === "undefined") return "tw-ssr";
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 8) {
      return existing.trim();
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `tw-${crypto.randomUUID()}`
        : `tw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return "tw-ephemeral";
  }
}

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData =
    typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function getReadyServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (!existing) {
      await navigator.serviceWorker.register("/sw.js");
    }
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), 6000)
    );
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

export async function getBrowserPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await getReadyServiceWorkerRegistration();
    if (!reg?.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function ensurePushSubscribed(
  settings: UserSettings,
  options?: { requestPermission?: boolean }
): Promise<EnsurePushResult> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      subscribed: false,
      permission: "unsupported",
      error: "הדפדפן אינו תומך בהתראות Web Push.",
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission !== "granted") {
    if (options?.requestPermission) {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = Notification.permission;
      }
    }
    if (permission !== "granted") {
      return {
        ok: false,
        subscribed: false,
        permission,
        error:
          permission === "denied"
            ? "הרשאת ההתראות חסומה בדפדפן — יש לאפשר אותה בהגדרות האתר."
            : "נדרשת הרשאת התראות כדי להפעיל Web Push.",
      };
    }
  }

  let publicKey = "";
  try {
    const keyRes = await fetch("/api/push/vapid-public-key", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (keyRes.status === 503) {
      return {
        ok: false,
        subscribed: false,
        permission,
        offline: true,
        error: "שירות ההתראות ברקע (Python) אינו מחובר כרגע.",
      };
    }
    if (!keyRes.ok) {
      return {
        ok: false,
        subscribed: false,
        permission,
        error: `שגיאה בשליפת מפתח VAPID (${keyRes.status})`,
      };
    }
    const keyData = (await keyRes.json()) as { publicKey?: string };
    publicKey = typeof keyData.publicKey === "string" ? keyData.publicKey.trim() : "";
    if (!publicKey) {
      return {
        ok: false,
        subscribed: false,
        permission,
        error: "מפתח VAPID חסר מהשרת.",
      };
    }
  } catch {
    return {
      ok: false,
      subscribed: false,
      permission,
      offline: true,
      error: "לא ניתן להתחבר לשירות ההתראות ברקע (Python).",
    };
  }

  const reg = await getReadyServiceWorkerRegistration();
  if (!reg?.pushManager) {
    return {
      ok: false,
      subscribed: false,
      permission,
      error: "ה-Service Worker עדיין לא פעיל — רענן את הדף ונסה שוב.",
    };
  }

  const applicationServerKey = urlBase64ToUint8Array(publicKey);

  try {
    let subscription = await reg.pushManager.getSubscription();
    if (subscription) {
      const existingKeyBuf = subscription.options?.applicationServerKey;
      if (existingKeyBuf) {
        const existingKey = new Uint8Array(existingKeyBuf);
        if (!uint8ArraysEqual(existingKey, applicationServerKey)) {
          const oldEndpoint = subscription.endpoint;
          try {
            await fetch("/api/push/unsubscribe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ endpoint: oldEndpoint }),
              cache: "no-store",
            });
          } catch {
            // Best-effort cleanup of stale server endpoint
          }
          await subscription.unsubscribe();
          subscription = null;
        }
      }
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const clientId = getOrCreateClientId();
    const subRes = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId,
        subscription: subscription.toJSON(),
        settings,
      }),
      cache: "no-store",
    });

    if (subRes.status === 503) {
      return {
        ok: false,
        subscribed: false,
        permission,
        offline: true,
        error: "שירות ההתראות ברקע (Python) אינו מחובר כרגע.",
      };
    }
    if (!subRes.ok) {
      return {
        ok: false,
        subscribed: false,
        permission,
        error: `רישום ההתראות נכשל (${subRes.status})`,
      };
    }

    const data = (await subRes.json()) as {
      ok?: boolean;
      subscriptionCount?: number;
    };

    return {
      ok: Boolean(data.ok ?? true),
      subscribed: true,
      permission,
      subscriptionCount:
        typeof data.subscriptionCount === "number" ? data.subscriptionCount : 1,
    };
  } catch (err) {
    return {
      ok: false,
      subscribed: false,
      permission,
      error:
        err instanceof Error
          ? err.message
          : "לא ניתן היה לרשום את הדפדפן להתראות Web Push.",
    };
  }
}

export async function unsubscribePush(): Promise<boolean> {
  const sub = await getBrowserPushSubscription();
  if (!sub) return true;
  try {
    await fetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
      cache: "no-store",
    });
  } catch {
    // Continue unsubscribing locally even if backend is offline
  }
  try {
    return await sub.unsubscribe();
  } catch {
    return false;
  }
}

let syncDebounceTimer: number | undefined;
let pendingSyncResolvers: Array<(ok: boolean) => void> = [];
let latestPendingSettings: UserSettings | null = null;

async function postSyncSettingsNow(settings: UserSettings): Promise<boolean> {
  try {
    const res = await fetch("/api/push/sync-settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId: getOrCreateClientId(),
        settings,
      }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok ?? true);
  } catch {
    return false;
  }
}

export function syncSettingsToPython(
  settings: UserSettings,
  options?: { immediate?: boolean }
): Promise<boolean> {
  if (options?.immediate || typeof window === "undefined") {
    if (syncDebounceTimer !== undefined && typeof window !== "undefined") {
      window.clearTimeout(syncDebounceTimer);
      syncDebounceTimer = undefined;
    }
    const resolvers = pendingSyncResolvers;
    pendingSyncResolvers = [];
    latestPendingSettings = null;
    return postSyncSettingsNow(settings).then((ok) => {
      for (const resolve of resolvers) resolve(ok);
      return ok;
    });
  }

  latestPendingSettings = settings;
  return new Promise<boolean>((resolve) => {
    pendingSyncResolvers.push(resolve);
    if (syncDebounceTimer !== undefined) {
      window.clearTimeout(syncDebounceTimer);
    }
    syncDebounceTimer = window.setTimeout(() => {
      syncDebounceTimer = undefined;
      const toSend = latestPendingSettings;
      const resolvers = pendingSyncResolvers;
      latestPendingSettings = null;
      pendingSyncResolvers = [];
      if (!toSend) {
        for (const r of resolvers) r(false);
        return;
      }
      void postSyncSettingsNow(toSend).then((ok) => {
        for (const r of resolvers) r(ok);
      });
    }, 300);
  });
}

export async function fetchPythonPushStatus(): Promise<PythonPushStatus> {
  const clientId = getExistingClientId();
  const browserSub = await getBrowserPushSubscription();
  if (!clientId) {
    return {
      ...DEFAULT_PYTHON_PUSH_STATUS,
      browserSubscribed: Boolean(browserSub),
    };
  }

  const response = await fetch(
    `/api/push/status?clientId=${encodeURIComponent(clientId)}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    }
  ).catch(() => null);

  if (!response || !response.ok) {
    return {
      ...DEFAULT_PYTHON_PUSH_STATUS,
      browserSubscribed: Boolean(browserSub),
    };
  }

  try {
    const data = (await response.json()) as Partial<PythonPushStatus> & {
      ok?: boolean;
      offline?: boolean;
    };
    if (data.offline || data.ok === false) {
      return {
        ...DEFAULT_PYTHON_PUSH_STATUS,
        browserSubscribed: Boolean(browserSub),
      };
    }

    const subscriptionCount =
      typeof data.subscriptionCount === "number" ? data.subscriptionCount : 0;

    return {
      connected: true,
      running: data.running !== false,
      desktopToastEnabled: Boolean(data.desktopToastEnabled),
      subscriptionCount,
      browserSubscribed: Boolean(browserSub) && subscriptionCount > 0,
      syncedClsId: typeof data.syncedClsId === "number" ? data.syncedClsId : null,
      nextSyncLabel:
        typeof data.nextSyncLabel === "string" ? data.nextSyncLabel : null,
      lastSyncAt: typeof data.lastSyncAt === "string" ? data.lastSyncAt : null,
      lastStatus: typeof data.lastStatus === "string" ? data.lastStatus : null,
      lastError: typeof data.lastError === "string" ? data.lastError : null,
      recentNotifications: Array.isArray(data.recentNotifications)
        ? data.recentNotifications
        : [],
    };
  } catch {
    return {
      ...DEFAULT_PYTHON_PUSH_STATUS,
      browserSubscribed: Boolean(browserSub),
    };
  }
}

export async function triggerPythonCheckNow(): Promise<PythonCheckNowResult> {
  try {
    const res = await fetch("/api/push/check-now", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId: getOrCreateClientId(),
        force: true,
      }),
      cache: "no-store",
    });

    if (res.status === 503) {
      return {
        ok: false,
        offline: true,
        error: "Python notification service is not connected",
      };
    }
    const data = (await res.json()) as PythonCheckNowResult;
    return data;
  } catch {
    return {
      ok: false,
      offline: true,
      error: "Python notification service is not connected",
    };
  }
}

export async function triggerPythonTestNotification(): Promise<PythonTestNotificationResult> {
  try {
    const res = await fetch("/api/push/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        clientId: getOrCreateClientId(),
      }),
      cache: "no-store",
    });

    if (res.status === 503) {
      return {
        ok: false,
        offline: true,
        error: "Python notification service is not connected",
      };
    }
    const data = (await res.json()) as PythonTestNotificationResult;
    return data;
  } catch {
    return {
      ok: false,
      offline: true,
      error: "Python notification service is not connected",
    };
  }
}

export async function deleteMyDataFromPython(): Promise<PythonDeleteDataResult> {
  // Cancel any debounced settings sync so it does not re-create server state right after deletion
  if (syncDebounceTimer !== undefined && typeof window !== "undefined") {
    window.clearTimeout(syncDebounceTimer);
    syncDebounceTimer = undefined;
  }
  const pending = pendingSyncResolvers;
  pendingSyncResolvers = [];
  latestPendingSettings = null;
  for (const resolve of pending) resolve(false);

  const clientId = getExistingClientId();
  const browserSub = await getBrowserPushSubscription();
  const endpoint = browserSub?.endpoint;

  let serverResult: PythonDeleteDataResult = {
    ok: true,
    deletedSubscriptions: 0,
    deletedState: 0,
  };

  if (clientId || endpoint) {
    try {
      const payload: { clientId?: string; endpoint?: string } = {};
      if (clientId) payload.clientId = clientId;
      if (endpoint) payload.endpoint = endpoint;

      const res = await fetch("/api/push/delete-data", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      });

      if (res.status === 503) {
        serverResult = {
          ok: false,
          offline: true,
          error: "Background push service is not connected",
        };
      } else if (!res.ok) {
        serverResult = {
          ok: false,
          error: `HTTP ${res.status}`,
        };
      } else {
        const data = (await res.json()) as {
          ok?: boolean;
          deletedSubscriptions?: number;
          deletedState?: number;
        };
        serverResult = {
          ok: Boolean(data.ok ?? true),
          deletedSubscriptions:
            typeof data.deletedSubscriptions === "number"
              ? data.deletedSubscriptions
              : 0,
          deletedState:
            typeof data.deletedState === "number" ? data.deletedState : 0,
        };
      }
    } catch {
      serverResult = {
        ok: false,
        offline: true,
        error: "Background push service is not connected",
      };
    }
  }

  let unsubscribedBrowser = false;
  if (browserSub) {
    try {
      unsubscribedBrowser = await browserSub.unsubscribe();
    } catch {
      unsubscribedBrowser = false;
    }
  }

  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage cleanup errors
  }

  return {
    ...serverResult,
    unsubscribedBrowser,
  };
}
