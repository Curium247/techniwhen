/**
 * Android background sync job.
 *
 * Loaded by the APK's headless WebView (JobScheduler) on the same battery-saving
 * schedule as the web app (every 30 min 06:00–17:00 + once at 22:00). It reuses the
 * exact same parser, filtering rules and notification logic as the foreground app.
 */
import type { ScheduleBundle } from "../shared/types";
import {
  filterChanges,
  filterExams,
  getNextSyncInfo,
  shouldRunBackgroundSync,
} from "../shared/scheduleEngine";

const RETRY_MS = 10 * 60 * 1000;

/** Offline / server error: retry soon during the active window (like the PWA's one-off retry sync). */
function retryDelayMs(): number {
  const next = getNextSyncInfo(new Date()).msUntilNextSync;
  return shouldRunBackgroundSync(new Date(), null).allowed ? Math.min(next, RETRY_MS) : next;
}
import {
  loadCachedBundle,
  loadCachedClasses,
  loadSettings,
  saveCachedBundle,
} from "../client/lib/storage";
import { checkAndNotifyUpdates } from "../client/lib/notifications";
import { getNativeBridge, nativeBuildBundle, nativeLog } from "../client/lib/native";

interface JobResult {
  ok: boolean;
  reason?: string;
  enabled: boolean;
  nextDelayMs: number;
  lastUpdated?: string;
}

async function runJob(): Promise<JobResult> {
  const settings = loadSettings();
  const next = () => getNextSyncInfo(new Date()).msUntilNextSync;

  if (!settings.backgroundSyncEnabled) {
    return { ok: true, reason: "disabled", enabled: false, nextDelayMs: next() };
  }

  const clsId = settings.selectedClsId;
  const cached = loadCachedBundle(clsId);
  const isFirstLoadForClass = cached === null;

  let bundle: ScheduleBundle;
  try {
    bundle = await nativeBuildBundle(clsId);
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
      enabled: true,
      nextDelayMs: retryDelayMs(),
    };
  }

  saveCachedBundle(clsId, bundle);

  const classes = loadCachedClasses();
  const selectedClass = classes.all.find((c) => c.cls === clsId) ?? bundle.className;
  const filteredChanges = filterChanges(
    bundle.changes,
    settings.subjectFilters,
    settings.combineConsecutive,
    bundle,
    selectedClass
  );
  const filteredExams = filterExams(bundle.exams, settings.subjectFilters, bundle, selectedClass);

  await checkAndNotifyUpdates(
    filteredChanges,
    filteredExams,
    settings,
    isFirstLoadForClass,
    () => {
      // No in-app toasts in the background
    }
  );

  return { ok: true, enabled: true, nextDelayMs: next(), lastUpdated: bundle.lastUpdated };
}

function finish(result: JobResult): void {
  const bridge = getNativeBridge();
  if (bridge) {
    bridge.jobDone(JSON.stringify(result));
  } else {
    console.log("[techniwhen bg]", result);
  }
}

runJob()
  .then(finish)
  .catch((err: unknown) => {
    nativeLog(`bg job crashed: ${String(err)}`);
    finish({
      ok: false,
      reason: String(err),
      enabled: true,
      nextDelayMs: retryDelayMs(),
    });
  });
