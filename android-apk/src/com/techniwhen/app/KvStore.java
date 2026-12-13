package com.techniwhen.app;

import android.content.Context;
import android.util.Base64;

import org.json.JSONArray;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.Charset;
import java.util.HashMap;
import java.util.Map;

/**
 * Durable key/value store backing the web app's storage inside the APK.
 * One file per key under files/kv, written atomically, shared by the UI WebView and the
 * background job WebView (same process), so seen-change IDs survive process death.
 */
final class KvStore {
    private static final Charset UTF8 = Charset.forName("UTF-8");
    private static final Object LOCK = new Object();
    private static final Map<String, String> CACHE = new HashMap<String, String>();
    private static final String MISSING = "\u0000__missing__";

    private KvStore() {}

    private static File dir(Context ctx) {
        File d = new File(ctx.getFilesDir(), "kv");
        if (!d.exists()) {
            //noinspection ResultOfMethodCallIgnored
            d.mkdirs();
        }
        return d;
    }

    private static String fileNameFor(String key) {
        return Base64.encodeToString(key.getBytes(UTF8), Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    private static String keyFromFileName(String name) {
        try {
            return new String(Base64.decode(name, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING), UTF8);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    static String get(Context ctx, String key) {
        if (key == null) return null;
        synchronized (LOCK) {
            String cached = CACHE.get(key);
            if (cached != null) return MISSING.equals(cached) ? null : cached;
            File f = new File(dir(ctx), fileNameFor(key));
            String value = null;
            if (f.exists()) {
                try {
                    value = new String(readAll(new FileInputStream(f)), UTF8);
                } catch (IOException e) {
                    value = null;
                }
            }
            CACHE.put(key, value == null ? MISSING : value);
            return value;
        }
    }

    static void set(Context ctx, String key, String value) {
        if (key == null) return;
        if (value == null) {
            remove(ctx, key);
            return;
        }
        synchronized (LOCK) {
            File d = dir(ctx);
            File target = new File(d, fileNameFor(key));
            File tmp = new File(d, fileNameFor(key) + ".tmp");
            FileOutputStream out = null;
            try {
                out = new FileOutputStream(tmp);
                out.write(value.getBytes(UTF8));
                out.getFD().sync();
                out.close();
                out = null;
                if (!tmp.renameTo(target)) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                    //noinspection ResultOfMethodCallIgnored
                    tmp.renameTo(target);
                }
                CACHE.put(key, value);
            } catch (IOException e) {
                CACHE.remove(key);
            } finally {
                if (out != null) {
                    try { out.close(); } catch (IOException ignored) { }
                }
            }
        }
    }

    static void remove(Context ctx, String key) {
        synchronized (LOCK) {
            //noinspection ResultOfMethodCallIgnored
            new File(dir(ctx), fileNameFor(key)).delete();
            CACHE.put(key, MISSING);
        }
    }

    static String keysJson(Context ctx) {
        synchronized (LOCK) {
            JSONArray arr = new JSONArray();
            String[] names = dir(ctx).list();
            if (names != null) {
                for (String n : names) {
                    if (n.endsWith(".tmp")) continue;
                    String k = keyFromFileName(n);
                    if (k != null) arr.put(k);
                }
            }
            return arr.toString();
        }
    }

    static void clear(Context ctx) {
        synchronized (LOCK) {
            File[] files = dir(ctx).listFiles();
            if (files != null) {
                for (File f : files) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
            CACHE.clear();
        }
    }

    static byte[] readAll(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } finally {
            in.close();
        }
    }
}
