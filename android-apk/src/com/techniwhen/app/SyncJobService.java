package com.techniwhen.app;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * Background sync: loads bg.html in a headless WebView, which runs the very same
 * parser, filters and notification rules as the app, then reports back via jobDone().
 */
public class SyncJobService extends JobService implements Bridge.JobListener {
    private static final String TAG = "techniwhen";
    private static final long TIMEOUT_MS = 90 * 1000L;
    private static final long RETRY_MS = 10 * 60 * 1000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private JobParameters current;
    private boolean finished;

    private final Runnable timeout = new Runnable() {
        @Override
        public void run() {
            Log.w(TAG, "background job timed out");
            complete(SyncScheduler.msUntilNextSlot(System.currentTimeMillis()), true);
        }
    };

    @Override
    public boolean onStartJob(JobParameters params) {
        current = params;
        finished = false;
        if (!SyncScheduler.isEnabled(this)) {
            return false;
        }
        try {
            web = new WebView(this);
            WebHost.configure(web, new Bridge(this, null, this), false);
            web.loadUrl(WebHost.ORIGIN + "bg.html");
            main.postDelayed(timeout, TIMEOUT_MS);
            return true;
        } catch (RuntimeException e) {
            // WebView unavailable (e.g. being updated) — try again later
            Log.w(TAG, "WebView unavailable for background job", e);
            destroyWeb();
            SyncScheduler.scheduleNext(this, RETRY_MS);
            return false;
        }
    }

    @Override
    public void onJobDone(final String resultJson) {
        main.post(new Runnable() {
            @Override
            public void run() {
                long next = SyncScheduler.msUntilNextSlot(System.currentTimeMillis());
                boolean enabled = true;
                try {
                    JSONObject r = new JSONObject(resultJson);
                    next = r.optLong("nextDelayMs", next);
                    enabled = r.optBoolean("enabled", true);
                    Log.i(TAG, "background job: " + resultJson);
                } catch (JSONException ignored) {
                    // keep defaults
                }
                complete(next, enabled);
            }
        });
    }

    private void complete(long nextDelayMs, boolean enabled) {
        if (finished) return;
        finished = true;
        main.removeCallbacks(timeout);
        destroyWeb();
        JobParameters p = current;
        current = null;
        if (p != null) jobFinished(p, false);
        if (enabled && SyncScheduler.isEnabled(this)) {
            SyncScheduler.scheduleNext(this, nextDelayMs);
        }
    }

    private void destroyWeb() {
        if (web != null) {
            try {
                web.stopLoading();
                web.destroy();
            } catch (RuntimeException ignored) {
                // already gone
            }
            web = null;
        }
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        // System stopped us early (constraints lost / app scheduled a new slot)
        main.removeCallbacks(timeout);
        finished = true;
        current = null;
        destroyWeb();
        return true; // ask JobScheduler to retry with backoff
    }
}
