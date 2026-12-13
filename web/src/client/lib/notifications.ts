import { ExamItem, ScheduleChangeItem, UserSettings } from "../../shared/types";
import { getDaysUntilIsoDate } from "../../shared/scheduleEngine";
import {
  appendNotificationHistory,
  loadNotifiedExamIds,
  loadSeenChangeIds,
  saveNotifiedExamIds,
  saveSeenChangeIds,
} from "./storage";
import { syncSeenIdsToBackgroundDb as syncSeenIdsToSwDb } from "./backgroundSync";
import {
  isNativeApp,
  nativeNotificationPermission,
  nativeNotify,
  nativeRequestNotificationPermission,
} from "./native";

function syncSeenIdsToBackgroundDb(seen: Set<string>, exams: Set<string>): Promise<void> {
  if (isNativeApp()) return Promise.resolve();
  return syncSeenIdsToSwDb(seen, exams);
}

export interface ToastMessage {
  id: string;
  title: string;
  body?: string;
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (isNativeApp()) return nativeNotificationPermission();
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (isNativeApp()) return nativeRequestNotificationPermission();
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function dispatchNotification(
  title: string,
  body: string,
  tag: string,
  onToast?: (msg: ToastMessage) => void,
  kind: "change" | "exam" | "test" | "info" = "info",
): Promise<void> {
  appendNotificationHistory({ kind, title, body });
  onToast?.({ id: `${tag}-${Date.now()}`, title, body });

  if (isNativeApp()) {
    if (nativeNotificationPermission() === "granted") nativeNotify(title, body, tag);
    return;
  }

  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          tag,
          icon: "/icons/icon-192.png",
          badge: "/icons/favicon.png",
          dir: "rtl",
          lang: "he",
        });
        return;
      }
    }
    new Notification(title, {
      body,
      tag,
      icon: "/icons/icon-192.png",
      dir: "rtl",
      lang: "he",
    });
  } catch {
    // Toast already shown as fallback
  }
}

export async function sendTestNotification(
  onToast: (msg: ToastMessage) => void
): Promise<void> {
  const perm = await requestNotificationPermission();
  const body =
    perm === "granted"
      ? isNativeApp()
        ? "ההתראות פעילות — תקבל עדכון על ביטולים, החלפות ומבחנים קרובים, גם כשהאפליקציה סגורה."
        : "התראות הדפדפן פעילות — תקבל עדכון על ביטולים, החלפות ומבחנים קרובים."
      : "מוצגת כהתראה בתוך האפליקציה (התראות דפדפן לא מאושרות).";

  await dispatchNotification(
    "בדיקת התראה — techniwhen",
    body,
    "techniwhen-test",
    onToast,
    "test",
  );
}

export async function checkAndNotifyUpdates(
  changes: ScheduleChangeItem[],
  exams: ExamItem[],
  settings: UserSettings,
  isFirstLoadForClass: boolean,
  onToast: (msg: ToastMessage) => void
): Promise<void> {
  // 1. Track & notify new schedule changes (cancellations & substitutions)
  const seenChanges = loadSeenChangeIds();
  const newChanges: ScheduleChangeItem[] = [];

  for (const ch of changes) {
    if (!seenChanges.has(ch.id)) {
      seenChanges.add(ch.id);
      if (!isFirstLoadForClass) {
        newChanges.push(ch);
      }
    }
  }
  saveSeenChangeIds(seenChanges);
  const notifiedExamsInitial = loadNotifiedExamIds();
  void syncSeenIdsToBackgroundDb(seenChanges, notifiedExamsInitial);

  if (settings.notifyChanges && newChanges.length > 0) {
    const first = newChanges[0];
    const kindHe =
      first.type === "cancellation" ? "ביטול במערכת שעות" : "החלפת מורה";
    const title =
      newChanges.length === 1
        ? `${kindHe} — ${first.subject || first.teacher}`
        : `${newChanges.length} שינויים חדשים במערכת`;
    const body =
      newChanges.length === 1
        ? `${first.date} • שעה ${first.hour} (${first.startTime}) • ${
            first.type === "substitution" && first.substituteTeacher
              ? `מילוי מקום: ${first.substituteTeacher}`
              : first.teacher
          }`
        : `הראשון: ${kindHe} (${first.subject || first.teacher}) ב-${first.date}`;

    await dispatchNotification(title, body, `changes-${first.id}`, onToast, "change");
  }

  // 2. Notify upcoming exams based on user's configured examReminderDays (default [7, 3, 1])
  if (settings.notifyExamsWeek && exams.length > 0) {
    const notifiedExams = loadNotifiedExamIds();
    const thresholds =
      Array.isArray(settings.examReminderDays) && settings.examReminderDays.length > 0
        ? [...settings.examReminderDays].sort((a, b) => a - b)
        : [7, 3, 1];

    const matchedReminders: Array<{ exam: ExamItem; days: number; key: string }> = [];
    for (const ex of exams) {
      const days = getDaysUntilIsoDate(ex.isoDate);
      if (days < 0) continue;
      // Pick the tightest configured threshold >= days (e.g. if thresholds=[1,3,7] and days=2, bucket=3)
      const bucket = thresholds.find((t) => days <= t);
      if (bucket === undefined) continue;
      const key = `${ex.id}_d${bucket}`;
      if (!notifiedExams.has(key) && !notifiedExams.has(ex.id)) {
        matchedReminders.push({ exam: ex, days, key });
      }
    }

    if (matchedReminders.length > 0) {
      const { exam: first, days } = matchedReminders[0];
      const whenHe =
        days === 0 ? "היום" : days === 1 ? "מחר" : `בעוד ${days} ימים`;

      for (const item of matchedReminders) {
        notifiedExams.add(item.key);
      }
      saveNotifiedExamIds(notifiedExams);
      void syncSeenIdsToBackgroundDb(seenChanges, notifiedExams);

      await dispatchNotification(
        `מבחן קרוב ${whenHe}: ${first.inferredSubject || first.subject}`,
        `${first.dayOfWeek} ${first.date} • ${first.startTime}–${first.endTime}${
          first.room ? ` • ${first.room}` : ""
        }`,
        `exam-${first.id}`,
        onToast,
        "exam",
      );
    }
  }
}
