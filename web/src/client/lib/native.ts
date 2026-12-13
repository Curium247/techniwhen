/**
 * Android APK bridge.
 *
 * When techniwhen runs inside the Android app, the Java shell injects
 * `window.TechniNative` (an @JavascriptInterface object). Everything here is a
 * thin, typed wrapper so the rest of the client can stay platform-agnostic.
 */
import type { ClassesApiResponse, ScheduleBundle } from "../../shared/types";
import { buildClassesResponseFromHtml, buildLiveScheduleBundle } from "../../worker/bundleBuilder";
import { buildFallbackSeedBundle } from "../../worker/seedData";

export interface TechniNativeBridge {
  kvGet(key: string): string | null;
  kvSet(key: string, value: string): void;
  kvRemove(key: string): void;
  kvKeys(): string;
  kvClear(): void;
  showNotification(title: string, body: string, tag: string, tab: string): void;
  notificationPermission(): string;
  requestNotificationPermission(): void;
  scheduleBackground(enabled: boolean, nextDelayMs: number): void;
  jobDone(resultJson: string): void;
  appVersion(): string;
  setThemeColor?(hex: string, dark: boolean): void;
  log(message: string): void;
}

declare global {
  interface Window {
    TechniNative?: TechniNativeBridge;
    __techniNative?: {
      onPermissionResult?: (state: string) => void;
      navigate?: (tab: string) => void;
      handleBack?: () => boolean;
    };
  }
}

export function getNativeBridge(): TechniNativeBridge | null {
  if (typeof window === "undefined") return null;
  return window.TechniNative ?? null;
}

export function isNativeApp(): boolean {
  return getNativeBridge() !== null;
}

function hooks() {
  if (!window.__techniNative) window.__techniNative = {};
  return window.__techniNative;
}

export function nativeLog(message: string): void {
  try {
    getNativeBridge()?.log(message);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Upstream fetching (native, CORS-free) → same parser + rules as the Worker
// ---------------------------------------------------------------------------

const UPSTREAM_TIMEOUT_MS = 15000;

export async function nativeFetchTab(tab: string, clsId: number, week?: number): Promise<string> {
  const params = new URLSearchParams({ tab, cls: String(clsId) });
  if (week !== undefined && week !== 0) params.set("week", String(week));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(`/__native/upstream?${params.toString()}`, {
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Upstream ${tab} returned HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** Live bundle built on-device. Throws when the school server is unreachable. */
export function nativeBuildBundle(clsId: number): Promise<ScheduleBundle> {
  return buildLiveScheduleBundle(clsId, nativeFetchTab);
}

export function nativeSeedBundle(clsId: number): ScheduleBundle {
  return buildFallbackSeedBundle(clsId);
}

export async function nativeFetchClasses(): Promise<ClassesApiResponse> {
  const html = await nativeFetchTab("changestable", 24);
  return buildClassesResponseFromHtml(html);
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export type NativePermission = "granted" | "denied" | "default";

export function nativeNotificationPermission(): NativePermission {
  const bridge = getNativeBridge();
  if (!bridge) return "denied";
  const v = bridge.notificationPermission();
  return v === "granted" || v === "denied" ? v : "default";
}

export function nativeRequestNotificationPermission(): Promise<NativePermission> {
  const bridge = getNativeBridge();
  if (!bridge) return Promise.resolve("denied");
  const current = nativeNotificationPermission();
  if (current === "granted") return Promise.resolve("granted");
  return new Promise((resolve) => {
    let settled = false;
    const finish = (state: string) => {
      if (settled) return;
      settled = true;
      resolve(state === "granted" ? "granted" : state === "denied" ? "denied" : "default");
    };
    hooks().onPermissionResult = finish;
    // Safety net in case the system dialog is dismissed without a callback
    setTimeout(() => finish(nativeNotificationPermission()), 60000);
    try {
      bridge.requestNotificationPermission();
    } catch {
      finish(nativeNotificationPermission());
    }
  });
}

export function nativeNotify(title: string, body: string, tag: string): void {
  const tab = tag.startsWith("exam-") ? "exams" : tag.startsWith("changes-") ? "changes" : "schedule";
  getNativeBridge()?.showNotification(title, body, tag, tab);
}

export function nativeScheduleBackground(enabled: boolean, nextDelayMs: number): void {
  try {
    getNativeBridge()?.scheduleBackground(enabled, Math.max(0, Math.round(nextDelayMs)));
  } catch {
    // ignore
  }
}

export function registerNativeNavigation(onNavigate: (tab: string) => void): () => void {
  const h = hooks();
  h.navigate = onNavigate;
  return () => {
    if (h.navigate === onNavigate) h.navigate = undefined;
  };
}

export function registerNativeBackHandler(handler: () => boolean): () => void {
  const h = hooks();
  h.handleBack = handler;
  return () => {
    if (h.handleBack === handler) h.handleBack = undefined;
  };
}

// ---------------------------------------------------------------------------
// Durable key/value storage (shared with the background job, crash-safe)
// ---------------------------------------------------------------------------

export const nativeKv = {
  get(key: string): string | null {
    const b = getNativeBridge();
    if (!b) return null;
    const v = b.kvGet(key);
    return v === undefined ? null : v;
  },
  set(key: string, value: string): void {
    getNativeBridge()?.kvSet(key, value);
  },
  remove(key: string): void {
    getNativeBridge()?.kvRemove(key);
  },
  keys(): string[] {
    try {
      const raw = getNativeBridge()?.kvKeys();
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch {
      return [];
    }
  },
  clear(): void {
    getNativeBridge()?.kvClear();
  },
};
