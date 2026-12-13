package com.techniwhen.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;

/** The `window.TechniNative` object exposed to the web app (UI and background job). */
final class Bridge {
    interface JobListener {
        void onJobDone(String resultJson);
    }

    static final String PREFS = "techniwhen_native";
    private static final String TAG = "techniwhen";

    private final Context app;
    private final MainActivity activity; // null in the background job
    private final JobListener jobListener; // null in the UI

    Bridge(Context context, MainActivity activity, JobListener jobListener) {
        this.app = context.getApplicationContext();
        this.activity = activity;
        this.jobListener = jobListener;
    }

    // ---- storage ----
    @JavascriptInterface public String kvGet(String key) { return KvStore.get(app, key); }
    @JavascriptInterface public void kvSet(String key, String value) { KvStore.set(app, key, value); }
    @JavascriptInterface public void kvRemove(String key) { KvStore.remove(app, key); }
    @JavascriptInterface public String kvKeys() { return KvStore.keysJson(app); }
    @JavascriptInterface public void kvClear() { KvStore.clear(app); }

    // ---- notifications ----
    @JavascriptInterface
    public void showNotification(String title, String body, String tag, String tab) {
        Notifier.show(app, title, body, tag, tab);
    }

    @JavascriptInterface
    public String notificationPermission() {
        return permissionState(app);
    }

    static String permissionState(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        boolean enabled = nm == null || nm.areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= 33) {
            boolean granted = ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
            if (granted && enabled) return "granted";
            boolean asked = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .getBoolean("notif_perm_asked", false);
            return (asked || (granted && !enabled)) ? "denied" : "default";
        }
        return enabled ? "granted" : "denied";
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        final MainActivity a = activity;
        if (a == null || Build.VERSION.SDK_INT < 33) {
            if (a != null) a.deliverPermissionResult(permissionState(app));
            return;
        }
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                a.requestNotificationPermissionFromUser();
            }
        });
    }

    // ---- background scheduling ----
    @JavascriptInterface
    public void scheduleBackground(boolean enabled, double nextDelayMs) {
        SharedPreferences p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        p.edit().putBoolean("bg_enabled", enabled).apply();
        if (enabled) {
            SyncScheduler.scheduleNext(app, (long) nextDelayMs);
        } else {
            SyncScheduler.cancel(app);
        }
    }

    @JavascriptInterface
    public void jobDone(String resultJson) {
        if (jobListener != null) jobListener.onJobDone(resultJson);
    }

    // ---- misc ----
    @JavascriptInterface
    public String appVersion() {
        return BuildInfo.VERSION_NAME;
    }

    @JavascriptInterface
    public void log(String message) {
        Log.i(TAG, "js: " + message);
    }

    @JavascriptInterface
    public void setThemeColor(final String hex, final boolean dark) {
        final Activity a = activity;
        if (a == null) return;
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                applySystemBars(a, hex, dark);
            }
        });
    }

    static void applySystemBars(Activity a, String hex, boolean dark) {
        int color;
        try {
            color = Color.parseColor(hex);
        } catch (IllegalArgumentException e) {
            return;
        }
        Window w = a.getWindow();
        w.setStatusBarColor(color);
        w.setNavigationBarColor(color);
        View decor = w.getDecorView();
        int flags = decor.getSystemUiVisibility();
        if (dark) {
            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        } else {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        decor.setSystemUiVisibility(flags);
        a.getWindow().getDecorView().setBackgroundColor(color);
    }
}
