package com.techniwhen.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.widget.FrameLayout;

import org.json.JSONObject;

public class MainActivity extends Activity {
    static final String EXTRA_TAB = "tab";
    private static final int REQ_NOTIFICATIONS = 7;
    private static final String PAPER = "#FDF6E3";

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView.setWebContentsDebuggingEnabled(
                (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);

        FrameLayout root = new FrameLayout(this);
        root.setFitsSystemWindows(true);
        root.setBackgroundColor(Color.parseColor(PAPER));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor(PAPER));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        WebHost.configure(web, new Bridge(this, this, null), true);
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        Notifier.ensureChannel(this);
        SyncScheduler.ensureScheduled(this);

        String tab = tabFrom(getIntent());
        web.loadUrl(WebHost.ORIGIN + "index.html" + (tab != null ? "?tab=" + Uri.encode(tab) : ""));

        // Android 13+: ask once on first launch (notifications are on by default in settings)
        if (Build.VERSION.SDK_INT >= 33
                && !getSharedPreferences(Bridge.PREFS, Context.MODE_PRIVATE).getBoolean("notif_perm_asked", false)
                && !"granted".equals(Bridge.permissionState(this))) {
            web.postDelayed(new Runnable() {
                @Override
                public void run() {
                    if (!isFinishing()) requestNotificationPermissionFromUser();
                }
            }, 1200);
        }
    }

    private static String tabFrom(Intent intent) {
        if (intent == null) return null;
        String tab = intent.getStringExtra(EXTRA_TAB);
        if (tab == null) return null;
        switch (tab) {
            case "schedule":
            case "changes":
            case "exams":
            case "tasks":
            case "events":
                return tab;
            default:
                return null;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String tab = tabFrom(intent);
        if (tab != null && web != null) {
            web.evaluateJavascript(
                    "window.__techniNative&&window.__techniNative.navigate&&window.__techniNative.navigate("
                            + JSONObject.quote(tab) + ")", null);
        }
    }

    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(
                "(function(){try{var n=window.__techniNative;return !!(n&&n.handleBack&&n.handleBack());}catch(e){return false;}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"true".equals(value)) {
                            moveTaskToBack(true);
                        }
                    }
                });
    }

    // ---- notification permission ----
    void requestNotificationPermissionFromUser() {
        android.content.SharedPreferences prefs = getSharedPreferences(Bridge.PREFS, Context.MODE_PRIVATE);
        boolean askedBefore = prefs.getBoolean("notif_perm_asked", false);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            if (askedBefore && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) {
                openNotificationSettings();
                deliverPermissionResult(Bridge.permissionState(this));
                return;
            }
            prefs.edit().putBoolean("notif_perm_asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
            return;
        }
        if (!"granted".equals(Bridge.permissionState(this))) {
            openNotificationSettings();
        }
        deliverPermissionResult(Bridge.permissionState(this));
    }

    private void openNotificationSettings() {
        try {
            Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
            startActivity(i);
        } catch (RuntimeException ignored) {
            // no settings screen available
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIFICATIONS) {
            deliverPermissionResult(Bridge.permissionState(this));
        }
    }

    void deliverPermissionResult(final String state) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web == null) return;
                web.evaluateJavascript(
                        "window.__techniNative&&window.__techniNative.onPermissionResult&&window.__techniNative.onPermissionResult("
                                + JSONObject.quote(state) + ")", null);
            }
        });
    }

    // ---- lifecycle ----
    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
