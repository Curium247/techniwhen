package com.techniwhen.app;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** CORS-free fetch of techni.shahaf.site tabs (the same requests the Cloudflare Worker made). */
final class Upstream {
    static final String BASE = "https://techni.shahaf.site/";
    private static final Set<String> TABS = new HashSet<String>(Arrays.asList(
            "changestable", "timetable", "changes", "exams", "events", "messages"));

    static final class Result {
        final int status;
        final byte[] body;
        final String charset;

        Result(int status, byte[] body, String charset) {
            this.status = status;
            this.body = body;
            this.charset = charset;
        }
    }

    private Upstream() {}

    static Result fetchTab(String tab, String cls, String week) {
        if (tab == null || !TABS.contains(tab) || cls == null || !cls.matches("\\d{1,4}")) {
            return new Result(400, "bad request".getBytes(), "utf-8");
        }
        if (week != null && !week.matches("-?\\d{1,2}")) week = null;
        HttpURLConnection conn = null;
        try {
            StringBuilder url = new StringBuilder(BASE)
                    .append("?tab=").append(URLEncoder.encode(tab, "UTF-8"))
                    .append("&cls=").append(cls);
            if (week != null && !"0".equals(week)) url.append("&week=").append(week);
            conn = (HttpURLConnection) new URL(url.toString()).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(12000);
            conn.setInstanceFollowRedirects(true);
            conn.setUseCaches(false);
            conn.setRequestProperty("User-Agent", "TechniWhen/3.0 (Android app; +https://techni.shahaf.site/)");
            conn.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
            conn.setRequestProperty("Accept-Language", "he-IL,he;q=0.9,en;q=0.5");
            int code = conn.getResponseCode();
            InputStream in = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            byte[] body = in == null ? new byte[0] : KvStore.readAll(in);
            String charset = "utf-8";
            String ct = conn.getContentType();
            if (ct != null) {
                int i = ct.toLowerCase().indexOf("charset=");
                if (i >= 0) charset = ct.substring(i + 8).trim().replace("\"", "");
            }
            return new Result(code >= 400 ? 502 : 200, body, charset);
        } catch (IOException e) {
            return new Result(504, ("upstream error: " + e.getMessage()).getBytes(), "utf-8");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
