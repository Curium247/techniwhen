package com.techniwhen.app;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Serves the bundled web app from APK assets at https://appassets.androidplatform.net/
 * (a real https origin, so localStorage / fetch / workers behave like on the web) and
 * proxies /__native/upstream to the school site natively (no CORS limits).
 */
final class WebHost {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST + "/";

    private WebHost() {}

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    static void configure(WebView web, Bridge bridge, boolean foreground) {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setSupportMultipleWindows(false);
        web.addJavascriptInterface(bridge, "TechniNative");
        web.setWebViewClient(new Client(web.getContext().getApplicationContext(), foreground));
    }

    private static final class Client extends WebViewClient {
        private final Context app;
        private final boolean foreground;

        Client(Context app, boolean foreground) {
            this.app = app;
            this.foreground = foreground;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !HOST.equals(uri.getHost())) return null;
            String path = uri.getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";

            if (path.startsWith("/__native/upstream")) {
                Upstream.Result r = Upstream.fetchTab(
                        uri.getQueryParameter("tab"),
                        uri.getQueryParameter("cls"),
                        uri.getQueryParameter("week"));
                return response("text/html", r.charset, r.status, r.body, true);
            }
            if (path.startsWith("/api/")) {
                byte[] body = "{\"ok\":false,\"offline\":true,\"error\":\"Not available in the Android app\"}".getBytes();
                return response("application/json", "utf-8", 404, body, true);
            }
            return asset(path);
        }

        private WebResourceResponse asset(String path) {
            String clean = path.replace("..", "");
            while (clean.startsWith("/")) clean = clean.substring(1);
            try {
                InputStream in = app.getAssets().open("web/" + clean);
                WebResourceResponse res = new WebResourceResponse(mimeFor(clean), charsetFor(clean), in);
                Map<String, String> headers = new HashMap<String, String>();
                headers.put("Cache-Control", clean.startsWith("assets/") ? "max-age=31536000, immutable" : "no-cache");
                res.setResponseHeaders(headers);
                return res;
            } catch (IOException e) {
                return response("text/plain", "utf-8", 404, "Not found".getBytes(), false);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && HOST.equals(uri.getHost())) return false;
            if (!foreground || uri == null) return true;
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, uri);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                app.startActivity(i);
            } catch (ActivityNotFoundException ignored) {
                // nothing can open it
            }
            return true;
        }
    }

    private static WebResourceResponse response(String mime, String charset, int status, byte[] body, boolean noStore) {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", noStore ? "no-store" : "no-cache");
        headers.put("Access-Control-Allow-Origin", ORIGIN.substring(0, ORIGIN.length() - 1));
        String reason;
        switch (status) {
            case 200: reason = "OK"; break;
            case 400: reason = "Bad Request"; break;
            case 404: reason = "Not Found"; break;
            case 502: reason = "Bad Gateway"; break;
            default: reason = "Gateway Timeout"; break;
        }
        return new WebResourceResponse(mime, charset, status, reason, headers, new ByteArrayInputStream(body));
    }

    private static String charsetFor(String path) {
        String m = mimeFor(path);
        return (m.startsWith("text/") || m.endsWith("javascript") || m.endsWith("json")) ? "utf-8" : null;
    }

    static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".ttf")) return "font/ttf";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".webp")) return "image/webp";
        return "application/octet-stream";
    }
}
