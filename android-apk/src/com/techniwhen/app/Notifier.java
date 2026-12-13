package com.techniwhen.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;

/** Posts Android notifications for new cancellations / substitutions / upcoming exams. */
final class Notifier {
    static final String CHANNEL_ID = "techniwhen_updates";

    private Notifier() {}

    static void ensureChannel(Context ctx) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID, "עדכוני מערכת שעות", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("ביטולים, החלפות מורה ומבחנים קרובים");
        ch.enableLights(true);
        ch.setLightColor(Color.parseColor("#3D5AF1"));
        nm.createNotificationChannel(ch);
    }

    static void show(Context ctx, String title, String body, String tag, String tab) {
        if (!"granted".equals(Bridge.permissionState(ctx))) return;
        ensureChannel(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        String safeTag = tag == null ? "techniwhen" : tag;
        int id = safeTag.hashCode() & 0x7fffffff;

        Intent open = new Intent(ctx, MainActivity.class);
        open.setAction(Intent.ACTION_VIEW);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (tab != null) open.putExtra(MainActivity.EXTRA_TAB, tab);
        PendingIntent pi = PendingIntent.getActivity(ctx, id, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification n = new Notification.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(Color.parseColor("#3D5AF1"))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setShowWhen(true)
                .setCategory(Notification.CATEGORY_EVENT)
                .build();
        try {
            nm.notify(safeTag, id, n);
        } catch (SecurityException ignored) {
            // permission revoked meanwhile
        }
    }
}
