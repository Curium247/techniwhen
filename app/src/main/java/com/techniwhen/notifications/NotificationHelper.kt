package com.techniwhen.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.techniwhen.MainActivity
import com.techniwhen.R
import com.techniwhen.data.ChangeType
import com.techniwhen.data.ExamItem
import com.techniwhen.data.ScheduleChangeItem
import kotlin.math.abs

object NotificationHelper {

    const val CHANNEL_CHANGES_ID = "techniwhen_schedule_changes"
    const val CHANNEL_EXAMS_ID = "techniwhen_upcoming_exams"

    fun createChannels(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return

            val changesChannel = NotificationChannel(
                CHANNEL_CHANGES_ID,
                "שינויים וביטולים במערכת",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "התראות על ביטולי שיעורים והחלפות מורים במערכת השעות"
                enableVibration(true)
            }

            val examsChannel = NotificationChannel(
                CHANNEL_EXAMS_ID,
                "תזכורות למבחנים (שבוע מראש)",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "תזכורת שבוע לפני מבחן כולל יום, שעה, מקצוע ונושא המבחן"
                enableVibration(true)
            }

            manager.createNotificationChannel(changesChannel)
            manager.createNotificationChannel(examsChannel)
        }
    }

    private fun hasNotificationPermission(context: Context): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    private fun createLaunchPendingIntent(context: Context, requestCode: Int): PendingIntent {
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getActivity(context, requestCode, intent, flags)
    }

    fun notifyScheduleChange(
        context: Context,
        classDisplayName: String,
        change: ScheduleChangeItem
    ) {
        createChannels(context)
        if (!hasNotificationPermission(context)) return

        val title = when (change.changeType) {
            ChangeType.CANCELLATION -> "ביטול במערכת שעות • כיתה $classDisplayName"
            ChangeType.SUBSTITUTION -> "החלפת מורה במערכת • כיתה $classDisplayName"
            else -> "שינוי במערכת שעות • כיתה $classDisplayName"
        }

        val timeWindow = if (change.startTime.isNotBlank() && change.endTime.isNotBlank()) {
            "שעה ${change.hour} (${change.startTime}–${change.endTime})"
        } else {
            "שעה ${change.hour}"
        }

        val shortText = when (change.changeType) {
            ChangeType.CANCELLATION -> {
                val teacherPart = if (change.originalTeacher.isNotBlank()) " (${change.originalTeacher})" else ""
                "${change.dayName} ${change.dateString} • $timeWindow: ביטול ${change.subject}$teacherPart"
            }
            ChangeType.SUBSTITUTION -> {
                val roomPart = if (change.room.isNotBlank()) " • חדר ${change.room}" else ""
                "${change.dayName} ${change.dateString} • $timeWindow: ${change.subject} (${change.originalTeacher} ← ${change.substituteTeacher})$roomPart"
            }
            else -> {
                "${change.dayName} ${change.dateString} • $timeWindow: ${change.description.ifBlank { change.subject }}"
            }
        }

        val detailLines = buildString {
            appendLine("יום ותאריך: ${change.dayName}, ${change.dateString}")
            appendLine("שעה: $timeWindow")
            if (change.subject.isNotBlank()) {
                appendLine("מקצוע: ${change.subject}")
            }
            when (change.changeType) {
                ChangeType.CANCELLATION -> {
                    if (change.originalTeacher.isNotBlank()) {
                        appendLine("מורה: ${change.originalTeacher}")
                    }
                    append("סטטוס: השיעור מבוטל")
                }
                ChangeType.SUBSTITUTION -> {
                    if (change.originalTeacher.isNotBlank() || change.substituteTeacher.isNotBlank()) {
                        appendLine("החלפת מורה: ${change.originalTeacher} ← ${change.substituteTeacher}")
                    }
                    if (change.room.isNotBlank()) {
                        append("חדר: ${change.room}")
                    }
                }
                else -> {
                    if (change.description.isNotBlank()) {
                        append("פירוט: ${change.description}")
                    }
                }
            }
        }.trim()

        val notificationId = 10000 + abs(change.id.hashCode() % 40000)
        val notification = NotificationCompat.Builder(context, CHANNEL_CHANGES_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(shortText)
            .setStyle(NotificationCompat.BigTextStyle().bigText(detailLines))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(createLaunchPendingIntent(context, notificationId))
            .build()

        try {
            NotificationManagerCompat.from(context).notify(notificationId, notification)
        } catch (_: SecurityException) {
        }
    }

    fun notifyUpcomingExam(
        context: Context,
        classDisplayName: String,
        exam: ExamItem
    ) {
        createChannels(context)
        if (!hasNotificationPermission(context)) return

        val whenBadge = when {
            exam.daysUntil <= 0 -> "היום"
            exam.daysUntil == 1 -> "מחר"
            exam.daysUntil == 7 -> "בעוד שבוע"
            else -> "בעוד ${exam.daysUntil} ימים"
        }

        val title = "תזכורת למבחן ($whenBadge) • כיתה $classDisplayName"

        val hoursText = if (exam.startHour == exam.endHour) {
            "שיעור ${exam.startHour}"
        } else {
            "שיעורים ${exam.startHour}–${exam.endHour}"
        }
        val timeText = if (exam.startTime.isNotBlank() && exam.endTime.isNotBlank()) {
            "${exam.startTime}–${exam.endTime} ($hoursText)"
        } else {
            hoursText
        }

        val whatExam = exam.examTitle.ifBlank { exam.subject }
        val shortText = "${exam.dayName} ${exam.dateString} • $timeText • ${exam.subject}: $whatExam"

        val bigText = buildString {
            appendLine("יום ותאריך: ${exam.dayName}, ${exam.dateString}")
            appendLine("שעה: $timeText")
            appendLine("מקצוע: ${exam.subject}")
            append("מה המבחן: $whatExam")
            if (exam.teacherGroup.isNotBlank()) {
                appendLine()
                append("קבוצה/מורה: ${exam.teacherGroup}")
            }
            if (exam.room.isNotBlank()) {
                appendLine()
                append("חדר: ${exam.room}")
            }
        }

        val notificationId = 50000 + abs(exam.id.hashCode() % 40000)
        val notification = NotificationCompat.Builder(context, CHANNEL_EXAMS_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(shortText)
            .setStyle(NotificationCompat.BigTextStyle().bigText(bigText))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(createLaunchPendingIntent(context, notificationId))
            .build()

        try {
            NotificationManagerCompat.from(context).notify(notificationId, notification)
        } catch (_: SecurityException) {
        }
    }

    fun sendTestNotifications(
        context: Context,
        classDisplayName: String = "יב'-2",
        sampleChange: ScheduleChangeItem? = null,
        sampleExam: ExamItem? = null
    ) {
        val changeToSend = sampleChange ?: ScheduleChangeItem(
            id = "test_change_${System.currentTimeMillis()}",
            dateString = "19.11.2026",
            dayName = "יום ה'",
            hour = 3,
            startTime = "09:55",
            endTime = "10:40",
            changeType = ChangeType.CANCELLATION,
            subject = "פיזיקה",
            originalTeacher = "כהן אלכסנדר",
            substituteTeacher = "",
            room = "",
            description = "ביטול שיעור פיזיקה"
        )

        val examToSend = sampleExam ?: ExamItem(
            id = "test_exam_${System.currentTimeMillis()}",
            dateString = "25.11.2026",
            dayName = "יום ד'",
            subject = "מתמטיקה",
            examTitle = "מבחן במתמטיקה - שאלון 582 (וקטורים ומרוכבים)",
            startHour = 1,
            endHour = 3,
            startTime = "08:15",
            endTime = "10:40",
            targetClasses = classDisplayName,
            teacherGroup = "בקבוצה של לוי דוד",
            room = "204",
            daysUntil = 7,
            rawText = "מבחן במתמטיקה"
        )

        notifyScheduleChange(context, classDisplayName, changeToSend)
        notifyUpcomingExam(context, classDisplayName, examToSend)
    }
}
