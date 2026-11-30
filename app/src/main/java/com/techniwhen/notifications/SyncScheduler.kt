package com.techniwhen.notifications

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import com.techniwhen.data.TechniRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

object SyncScheduler {

    const val ACTION_BACKGROUND_SYNC = "com.techniwhen.ACTION_BACKGROUND_SYNC"
    private const val ALARM_REQUEST_CODE = 9024
    private const val FIVE_MINUTES_MS = 5 * 60 * 1000L

    fun scheduleFiveMinuteAlarm(context: Context, enabled: Boolean = true) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val intent = Intent(context, BackgroundSyncReceiver::class.java).apply {
            action = ACTION_BACKGROUND_SYNC
        }
        val pendingIntent = PendingIntent.getBroadcast(
            context,
            ALARM_REQUEST_CODE,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        if (!enabled) {
            alarmManager.cancel(pendingIntent)
            return
        }

        val triggerAt = SystemClock.elapsedRealtime() + FIVE_MINUTES_MS
        try {
            alarmManager.setAndAllowWhileIdle(
                AlarmManager.ELAPSED_REALTIME_WAKEUP,
                triggerAt,
                pendingIntent
            )
        } catch (_: Throwable) {
            alarmManager.set(
                AlarmManager.ELAPSED_REALTIME_WAKEUP,
                triggerAt,
                pendingIntent
            )
        }
    }
}

class BackgroundSyncReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val appContext = context.applicationContext
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val repo = TechniRepository(appContext)
                val settings = repo.settingsFlow.value
                if (settings.autoSyncFiveMinutes) {
                    repo.refresh(forceNetwork = true)
                    SyncScheduler.scheduleFiveMinuteAlarm(appContext, enabled = true)
                } else {
                    SyncScheduler.scheduleFiveMinuteAlarm(appContext, enabled = false)
                }
            } catch (_: Throwable) {
            } finally {
                pendingResult.finish()
            }
        }
    }
}
