package com.techniwhen.app;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;

import java.util.Calendar;

/**
 * Schedules the background sync job on the app's battery-saving windows:
 * every 30 minutes between 06:00–17:00, plus once at 22:00 (same as the web app).
 */
final class SyncScheduler {
    static final int JOB_ID = 4242;
    private static final long FLEX_MS = 10 * 60 * 1000L;

    private SyncScheduler() {}

    static boolean isEnabled(Context ctx) {
        return ctx.getSharedPreferences(Bridge.PREFS, Context.MODE_PRIVATE).getBoolean("bg_enabled", true);
    }

    static void scheduleNext(Context ctx, long delayMs) {
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        long delay = Math.max(5000L, Math.min(delayMs, 24L * 60 * 60 * 1000));
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(ctx, SyncJobService.class))
                .setMinimumLatency(delay)
                .setOverrideDeadline(delay + FLEX_MS)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build();
        try {
            js.schedule(job);
        } catch (RuntimeException ignored) {
            // too many scheduled jobs / missing permission — nothing else to do
        }
    }

    /** Schedules the next slot unless a job is already pending. */
    static void ensureScheduled(Context ctx) {
        if (!isEnabled(ctx)) return;
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js == null) return;
        if (js.getPendingJob(JOB_ID) != null) return;
        scheduleNext(ctx, msUntilNextSlot(System.currentTimeMillis()));
    }

    static void cancel(Context ctx) {
        JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js != null) js.cancel(JOB_ID);
    }

    /** Java mirror of scheduleEngine.getNextSyncInfo (used only before the web app ran). */
    static long msUntilNextSlot(long nowMs) {
        Calendar now = Calendar.getInstance();
        now.setTimeInMillis(nowMs);
        int total = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        Calendar next = (Calendar) now.clone();
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (total < 6 * 60) {
            next.set(Calendar.HOUR_OF_DAY, 6);
            next.set(Calendar.MINUTE, 0);
        } else if (total < 17 * 60) {
            int slot = (total / 30 + 1) * 30;
            next.set(Calendar.HOUR_OF_DAY, slot / 60);
            next.set(Calendar.MINUTE, slot % 60);
        } else if (total < 22 * 60) {
            next.set(Calendar.HOUR_OF_DAY, 22);
            next.set(Calendar.MINUTE, 0);
        } else {
            next.add(Calendar.DAY_OF_MONTH, 1);
            next.set(Calendar.HOUR_OF_DAY, 6);
            next.set(Calendar.MINUTE, 0);
        }
        return Math.max(0L, next.getTimeInMillis() - nowMs);
    }
}
