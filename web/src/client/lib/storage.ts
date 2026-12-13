import {
  ClassesApiResponse,
  DEFAULT_SUBJECT_FILTERS,
  DEFAULT_USER_SETTINGS,
  NotificationHistoryItem,
  ScheduleBundle,
  SchoolClass,
  StudyTask,
  UserSettings,
} from "../../shared/types";
import {
  THEME_META_COLORS,
  applyThemeToDocument,
  applyUiStyleToDocument,
  normalizeThemeId,
  normalizeUiStyle,
} from "./themes";
import { isNativeApp, nativeKv } from "./native";

/**
 * Storage backend: browser localStorage on the web, durable native key/value files
 * inside the Android app (shared with the background sync job, survives process death).
 */
const store = {
  getItem(key: string): string | null {
    if (isNativeApp()) {
      const v = nativeKv.get(key);
      if (v !== null) return v;
      try {
        const legacy = localStorage.getItem(key);
        if (legacy !== null) nativeKv.set(key, legacy);
        return legacy;
      } catch {
        return null;
      }
    }
    return localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (isNativeApp()) {
      nativeKv.set(key, value);
      return;
    }
    localStorage.setItem(key, value);
  },
};

const SETTINGS_KEY = "techniwhen_settings_v2";
const CLASSES_KEY = "techniwhen_classes_v2";
const BUNDLE_PREFIX = "techniwhen_bundle_v2_";
const SEEN_CHANGES_KEY = "techniwhen_seen_changes_v2";
const NOTIFIED_EXAMS_KEY = "techniwhen_notified_exams_v2";
const STUDY_TASKS_KEY = "techniwhen_tasks_v3";
const NOTIF_HISTORY_KEY = "techniwhen_notif_history_v3";

export const DEFAULT_SETTINGS: UserSettings = {
  ...DEFAULT_USER_SETTINGS,
  theme: "notebook",
  uiStyle: "sketchbook",
};

export { THEME_META_COLORS, applyThemeToDocument, applyUiStyleToDocument };

export const FALLBACK_GRADES_9_TO_12: SchoolClass[] = [
  { cls: 1, grade: "ט", classNumber: 1, rawLabel: "ט' - 1", displayName: "ט' - 1" },
  { cls: 2, grade: "ט", classNumber: 2, rawLabel: "ט' - 2", displayName: "ט' - 2" },
  { cls: 3, grade: "ט", classNumber: 3, rawLabel: "ט' - 3", displayName: "ט' - 3" },
  { cls: 4, grade: "ט", classNumber: 4, rawLabel: "ט' - 4", displayName: "ט' - 4" },
  { cls: 37, grade: "ט", classNumber: 5, rawLabel: "ט' - 5", displayName: "ט' - 5" },
  { cls: 8, grade: "י", classNumber: 1, rawLabel: "י' - 1", displayName: "י' - 1" },
  { cls: 9, grade: "י", classNumber: 2, rawLabel: "י' - 2", displayName: "י' - 2" },
  { cls: 10, grade: "י", classNumber: 3, rawLabel: "י' - 3", displayName: "י' - 3" },
  { cls: 11, grade: "י", classNumber: 4, rawLabel: "י' - 4", displayName: "י' - 4" },
  { cls: 12, grade: "י", classNumber: 5, rawLabel: "י' - 5", displayName: "י' - 5" },
  { cls: 39, grade: "י", classNumber: 6, rawLabel: "י - 6", displayName: "י' - 6" },
  { cls: 16, grade: "יא", classNumber: 1, rawLabel: "יא'- 1", displayName: "יא' - 1" },
  { cls: 17, grade: "יא", classNumber: 2, rawLabel: "יא'- 2", displayName: "יא' - 2" },
  { cls: 18, grade: "יא", classNumber: 3, rawLabel: "יא'- 3", displayName: "יא' - 3" },
  { cls: 19, grade: "יא", classNumber: 4, rawLabel: "יא'- 4", displayName: "יא' - 4" },
  { cls: 20, grade: "יא", classNumber: 5, rawLabel: "יא'- 5", displayName: "יא' - 5" },
  { cls: 44, grade: "יא", classNumber: 6, rawLabel: "יא- 6", displayName: "יא' - 6" },
  { cls: 23, grade: "יב", classNumber: 1, rawLabel: "יב'- 1", displayName: "יב' - 1" },
  { cls: 24, grade: "יב", classNumber: 2, rawLabel: "יב'- 2", displayName: "יב' - 2" },
  { cls: 25, grade: "יב", classNumber: 3, rawLabel: "יב'- 3", displayName: "יב' - 3" },
  { cls: 26, grade: "יב", classNumber: 4, rawLabel: "יב'- 4", displayName: "יב' - 4" },
  { cls: 27, grade: "יב", classNumber: 5, rawLabel: "יב'- 5", displayName: "יב' - 5" },
  { cls: 45, grade: "יב", classNumber: 6, rawLabel: "יב'- 6", displayName: "יב' - 6" },
];

export const FALLBACK_COLLEGE_CLASSES: SchoolClass[] = [
  { cls: 29, grade: "יג", classNumber: 1, rawLabel: "יג'- 1", displayName: "יג' - 1", isCollege: true },
  { cls: 30, grade: "יג", classNumber: 2, rawLabel: "יג'- 2", displayName: "יג' - 2", isCollege: true },
  { cls: 31, grade: "יג", classNumber: 3, rawLabel: "יג'- 3", displayName: "יג' - 3", isCollege: true },
  { cls: 32, grade: "יג", classNumber: 4, rawLabel: "יג'- 4", displayName: "יג' - 4", isCollege: true },
  { cls: 34, grade: "יד", classNumber: 1, rawLabel: "יד'- 1", displayName: "יד' - 1", isCollege: true },
  { cls: 35, grade: "יד", classNumber: 2, rawLabel: "יד'- 2", displayName: "יד' - 2", isCollege: true },
  { cls: 36, grade: "יד", classNumber: 3, rawLabel: "יד'- 3", displayName: "יד' - 3", isCollege: true },
];

export const FALLBACK_CLASSES_RESPONSE: ClassesApiResponse = {
  grades9To12: FALLBACK_GRADES_9_TO_12,
  collegeGrades13To14: FALLBACK_COLLEGE_CLASSES,
  all: [...FALLBACK_GRADES_9_TO_12, ...FALLBACK_COLLEGE_CLASSES],
};

export function loadSettings(): UserSettings {
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme: normalizeThemeId(parsed.theme),
      uiStyle: normalizeUiStyle(parsed.uiStyle),
      largeText: Boolean(parsed.largeText),
      examReminderDays:
        Array.isArray(parsed.examReminderDays) && parsed.examReminderDays.length > 0
          ? parsed.examReminderDays
              .map((d) => Number(d))
              .filter((d) => Number.isFinite(d) && d >= 0 && d <= 14)
          : DEFAULT_SETTINGS.examReminderDays,
      // Always enforce compressed schedule even if legacy saved settings had combineConsecutive: false
      combineConsecutive: true,
      subjectFilters: {
        ...DEFAULT_SUBJECT_FILTERS,
        ...(parsed.subjectFilters ?? {}),
        unitLevels: {
          ...DEFAULT_SUBJECT_FILTERS.unitLevels,
          ...(parsed.subjectFilters?.unitLevels ?? {}),
        },
        hiddenSubjects: Array.isArray(parsed.subjectFilters?.hiddenSubjects)
          ? parsed.subjectFilters.hiddenSubjects
          : [],
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    const raw = JSON.stringify({
      ...settings,
      theme: normalizeThemeId(settings.theme),
      uiStyle: normalizeUiStyle(settings.uiStyle),
      combineConsecutive: true,
    });
    store.setItem(SETTINGS_KEY, raw);
    if (isNativeApp()) {
      // Mirror for the pre-render theme script in index.html
      try {
        localStorage.setItem(SETTINGS_KEY, raw);
      } catch {
        // ignore
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function applyLargeTextToDocument(largeText: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute(
    "data-large-text",
    largeText ? "true" : "false"
  );
}

export async function clearAllLocalData(): Promise<void> {
  // 1. Clear all techniwhen_* keys in localStorage
  if (typeof localStorage !== "undefined") {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("techniwhen_") || key.startsWith("techniwhen-"))) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  // 1b. Clear the Android app's durable storage
  if (isNativeApp()) {
    nativeKv.clear();
  }

  // 2. Delete techniwhen-bg-db in IndexedDB
  if (typeof indexedDB !== "undefined") {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const timer =
        typeof window !== "undefined" ? window.setTimeout(done, 2000) : undefined;
      try {
        const req = indexedDB.deleteDatabase("techniwhen-bg-db");
        req.onsuccess = () => {
          if (timer !== undefined) window.clearTimeout(timer);
          done();
        };
        req.onerror = () => {
          if (timer !== undefined) window.clearTimeout(timer);
          done();
        };
        req.onblocked = () => {
          if (timer !== undefined) window.clearTimeout(timer);
          done();
        };
      } catch {
        if (timer !== undefined) window.clearTimeout(timer);
        done();
      }
    });
  }

  // 3. Clear techniwhen-* caches in Cache Storage
  if (typeof caches !== "undefined") {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("techniwhen-"))
          .map((key) => caches.delete(key))
      );
    } catch {
      // Ignore cache deletion errors
    }
  }
}

export function loadCachedBundle(clsId: number): ScheduleBundle | null {
  try {
    const raw = store.getItem(`${BUNDLE_PREFIX}${clsId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScheduleBundle;
    if (!parsed || parsed.cls !== clsId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedBundle(clsId: number, bundle: ScheduleBundle): void {
  try {
    store.setItem(`${BUNDLE_PREFIX}${clsId}`, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedClasses(): ClassesApiResponse {
  try {
    const raw = store.getItem(CLASSES_KEY);
    if (!raw) return FALLBACK_CLASSES_RESPONSE;
    const parsed = JSON.parse(raw) as ClassesApiResponse;
    if (Array.isArray(parsed.grades9To12) && parsed.grades9To12.length > 0) {
      return parsed;
    }
    return FALLBACK_CLASSES_RESPONSE;
  } catch {
    return FALLBACK_CLASSES_RESPONSE;
  }
}

export function saveCachedClasses(data: ClassesApiResponse): void {
  try {
    store.setItem(CLASSES_KEY, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export function loadIdSet(key: string): Set<string> {
  try {
    const raw = store.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveIdSet(key: string, set: Set<string>): void {
  try {
    // Keep last 200 ids bounded
    const arr = Array.from(set).slice(-200);
    store.setItem(key, JSON.stringify(arr));
  } catch {
    // Ignore
  }
}

export function loadSeenChangeIds(): Set<string> {
  return loadIdSet(SEEN_CHANGES_KEY);
}

export function saveSeenChangeIds(set: Set<string>): void {
  saveIdSet(SEEN_CHANGES_KEY, set);
}

export function loadNotifiedExamIds(): Set<string> {
  return loadIdSet(NOTIFIED_EXAMS_KEY);
}

export function saveNotifiedExamIds(set: Set<string>): void {
  saveIdSet(NOTIFIED_EXAMS_KEY, set);
}

export function loadStudyTasks(): StudyTask[] {
  try {
    const raw = store.getItem(STUDY_TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudyTask[]) : [];
  } catch {
    return [];
  }
}

export function saveStudyTasks(tasks: StudyTask[]): void {
  try {
    store.setItem(STUDY_TASKS_KEY, JSON.stringify(tasks.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNotificationHistory(): NotificationHistoryItem[] {
  try {
    const raw = store.getItem(NOTIF_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NotificationHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveNotificationHistory(items: NotificationHistoryItem[]): void {
  try {
    store.setItem(NOTIF_HISTORY_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendNotificationHistory(
  entry: Omit<NotificationHistoryItem, "id" | "timestamp" | "read">
): NotificationHistoryItem[] {
  const existing = loadNotificationHistory();
  const next: NotificationHistoryItem[] = [
    {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      read: false,
      ...entry,
    },
    ...existing,
  ].slice(0, 50);
  saveNotificationHistory(next);
  return next;
}
