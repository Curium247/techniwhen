package com.techniwhen.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowDropDown
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.techniwhen.data.AppThemeOption
import com.techniwhen.data.CalendarEntry
import com.techniwhen.data.ChangeType
import com.techniwhen.data.ClassScheduleBundle
import com.techniwhen.data.ExamItem
import com.techniwhen.data.ScheduleChangeItem
import com.techniwhen.data.SchoolClass
import com.techniwhen.data.SyncState
import com.techniwhen.data.UserSettings

sealed class SelectedDetailItem {
    data class EntryDetail(val entry: CalendarEntry) : SelectedDetailItem()
    data class ChangeDetail(val change: ScheduleChangeItem) : SelectedDetailItem()
    data class ExamDetail(val exam: ExamItem) : SelectedDetailItem()
}

@Composable
fun TechniTopBar(
    selectedClass: SchoolClass?,
    isSyncing: Boolean,
    onOpenClassPicker: () -> Unit,
    onRefresh: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val palette = LocalTechniPalette.current
    Surface(
        color = palette.topBar,
        tonalElevation = 2.dp,
        shadowElevation = 2.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Mini sky-blue reminder + airplane emblem matching app icon
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(Color(0xFF38B2F6)),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "✈",
                            color = Color.White,
                            fontSize = 19.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    Column {
                        Text(
                            text = "techniwhen",
                            color = palette.textPrimary,
                            fontSize = 19.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        Text(
                            text = "מערכת שעות, שינויים ולוח מבחנים",
                            color = palette.textSecondary,
                            fontSize = 11.sp
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Quick Class Selector Pill
                    Surface(
                        color = palette.accentContainer,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, palette.accent.copy(alpha = 0.45f)),
                        modifier = Modifier.clickable { onOpenClassPicker() }
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = selectedClass?.displayName ?: "בחר כיתה",
                                color = palette.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                            Icon(
                                imageVector = Icons.Default.ArrowDropDown,
                                contentDescription = "בחר כיתה",
                                tint = palette.accent,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }

                    // Manual Refresh Button
                    IconButton(
                        onClick = onRefresh,
                        enabled = !isSyncing,
                        modifier = Modifier.size(38.dp)
                    ) {
                        if (isSyncing) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(20.dp),
                                color = palette.accent,
                                strokeWidth = 2.2.dp
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "רענן עכשיו",
                                tint = palette.textPrimary
                            )
                        }
                    }

                    // Settings Icon Button
                    IconButton(
                        onClick = onOpenSettings,
                        modifier = Modifier.size(38.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = "הגדרות",
                            tint = palette.textPrimary
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun GradeAndClassQuickBar(
    classes: List<SchoolClass>,
    selectedClsId: Int,
    onSelectClass: (Int) -> Unit
) {
    val palette = LocalTechniPalette.current
    val grades = remember(classes) {
        classes.map { it.grade }.distinct()
    }
    val currentClass = classes.find { it.clsId == selectedClsId } ?: classes.firstOrNull()
    var activeGrade by remember(currentClass?.grade) {
        mutableStateOf(currentClass?.grade ?: grades.firstOrNull() ?: "יב")
    }
    val classesInGrade = remember(classes, activeGrade) {
        classes.filter { it.grade == activeGrade }
    }

    Surface(
        color = palette.surface,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            // Grade row (ט', י', יא', יב') + classes within selected grade
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "שכבה:",
                    color = palette.textMuted,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                grades.forEach { grade ->
                    val isSelectedGrade = grade == activeGrade
                    Surface(
                        color = if (isSelectedGrade) palette.accent else palette.card,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(
                            1.dp,
                            if (isSelectedGrade) palette.accent else palette.cardBorder
                        ),
                        modifier = Modifier.clickable {
                            activeGrade = grade
                            val firstInGrade = classes.firstOrNull { it.grade == grade }
                            if (firstInGrade != null && currentClass?.grade != grade) {
                                onSelectClass(firstInGrade.clsId)
                            }
                        }
                    ) {
                        Text(
                            text = grade,
                            color = if (isSelectedGrade) palette.accentOn else palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "כיתה:",
                    color = palette.textMuted,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
                classesInGrade.forEach { schoolClass ->
                    val isSelected = schoolClass.clsId == selectedClsId
                    Surface(
                        color = if (isSelected) palette.accentContainer else palette.card,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(
                            1.dp,
                            if (isSelected) palette.accent else palette.cardBorder
                        ),
                        modifier = Modifier.clickable { onSelectClass(schoolClass.clsId) }
                    ) {
                        Text(
                            text = schoolClass.displayName,
                            color = if (isSelected) palette.accent else palette.textSecondary,
                            fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.Medium,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun SyncStatusBanner(
    bundle: ClassScheduleBundle?,
    syncState: SyncState,
    autoSyncEnabled: Boolean,
    onRetry: () -> Unit
) {
    val palette = LocalTechniPalette.current
    Column(modifier = Modifier.fillMaxWidth()) {
        // Offline alert banner when offline
        if (syncState.isOffline) {
            Surface(
                color = palette.offlineBg,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Warning,
                            contentDescription = "מצב לא מקוון",
                            tint = palette.offlineFg,
                            modifier = Modifier.size(18.dp)
                        )
                        Column {
                            Text(
                                text = "אין חיבור לאינטרנט — מוצג העדכון האחרון שנשמר",
                                color = palette.offlineFg,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "האפליקציה תתעדכן אוטומטית ברגע שהחיבור יחזור",
                                color = palette.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }
                    TextButton(onClick = onRetry) {
                        Text(
                            text = "נסה שוב",
                            color = palette.offlineFg,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }

        // Metadata bar: server timestamp & last local refresh time
        Surface(
            color = palette.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                val serverTs = bundle?.serverUpdateTimestamp?.takeIf { it.isNotBlank() }
                Text(
                    text = if (serverTs != null) "מעודכן ל: $serverTs" else "טוען נתוני מערכת...",
                    color = palette.textSecondary,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium
                )
                val syncTime = syncState.lastSyncTimeFormatted.takeIf { it.isNotBlank() }
                Text(
                    text = buildString {
                        if (syncTime != null) append("סנכרון: $syncTime")
                        if (autoSyncEnabled) {
                            if (isNotEmpty()) append(" • ")
                            append("כל 5 דק'")
                        }
                    },
                    color = palette.textMuted,
                    fontSize = 11.sp
                )
            }
        }
        HorizontalDivider(color = palette.cardBorder.copy(alpha = 0.6f), thickness = 1.dp)
    }
}

@Composable
fun SemanticBadge(
    label: String,
    fg: Color,
    bg: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        color = bg,
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(1.dp, fg.copy(alpha = 0.35f)),
        modifier = modifier
    ) {
        Text(
            text = label,
            color = fg,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
        )
    }
}

@Composable
fun ChangeTypeBadge(type: ChangeType, modifier: Modifier = Modifier) {
    val palette = LocalTechniPalette.current
    val style = palette.badgeForChangeType(type)
    SemanticBadge(
        label = style.labelHe,
        fg = style.fg,
        bg = style.bg,
        modifier = modifier
    )
}

@Composable
fun DaysUntilBadge(daysUntil: Int) {
    val palette = LocalTechniPalette.current
    val (label, fg, bg) = when {
        daysUntil < 0 -> Triple("עבר", palette.textMuted, palette.cardElevated)
        daysUntil == 0 -> Triple("היום!", palette.cancelFg, palette.cancelBg)
        daysUntil == 1 -> Triple("מחר!", palette.examFg, palette.examBg)
        daysUntil <= 7 -> Triple("בעוד $daysUntil ימים", palette.examFg, palette.examBg)
        else -> Triple("בעוד $daysUntil ימים", palette.accent, palette.accentContainer)
    }
    SemanticBadge(label = label, fg = fg, bg = bg)
}

@Composable
fun CalendarEntryCard(
    entry: CalendarEntry,
    showDayBadge: Boolean = false,
    onClick: () -> Unit
) {
    val palette = LocalTechniPalette.current
    val badgeStyle = palette.badgeForChangeType(entry.changeType)
    val stripColor = when (entry.changeType) {
        ChangeType.CANCELLATION -> palette.cancelFg
        ChangeType.SUBSTITUTION -> palette.subFg
        ChangeType.EXAM -> palette.examFg
        ChangeType.EVENT -> palette.eventFg
        ChangeType.REMOTE -> palette.remoteFg
        ChangeType.NONE -> palette.accent.copy(alpha = 0.55f)
    }
    val cardBg = when (entry.changeType) {
        ChangeType.CANCELLATION -> palette.cancelBg.copy(alpha = if (palette.isDark) 0.45f else 0.55f)
        ChangeType.SUBSTITUTION -> palette.subBg.copy(alpha = if (palette.isDark) 0.45f else 0.55f)
        ChangeType.EXAM -> palette.examBg.copy(alpha = if (palette.isDark) 0.45f else 0.55f)
        ChangeType.EVENT -> palette.eventBg.copy(alpha = if (palette.isDark) 0.45f else 0.55f)
        ChangeType.REMOTE -> palette.remoteBg.copy(alpha = if (palette.isDark) 0.45f else 0.55f)
        ChangeType.NONE -> palette.card
    }

    Surface(
        color = cardBg,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(
            width = if (entry.changeType != ChangeType.NONE) 1.4.dp else 1.dp,
            color = if (entry.changeType != ChangeType.NONE) stripColor.copy(alpha = 0.65f) else palette.cardBorder
        ),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            // Side indicator strip (on the right in RTL)
            Box(
                modifier = Modifier
                    .width(6.dp)
                    .fillMaxHeight()
                    .background(stripColor)
            )

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                // Header row: Hour + Time + Day + Change Badge
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val hourText = if (entry.endHour > entry.startHour) {
                            "שעות ${entry.startHour}–${entry.endHour}"
                        } else {
                            "שעה ${entry.hour}"
                        }
                        Surface(
                            color = palette.cardElevated,
                            shape = RoundedCornerShape(6.dp)
                        ) {
                            Text(
                                text = hourText,
                                color = palette.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }

                        if (entry.startTime.isNotBlank()) {
                            val timeLabel = if (entry.endTime.isNotBlank()) {
                                "${entry.startTime} - ${entry.endTime}"
                            } else {
                                entry.startTime
                            }
                            Text(
                                text = timeLabel,
                                color = palette.textSecondary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }

                        if (showDayBadge && entry.dayName.isNotBlank()) {
                            Text(
                                text = "• ${entry.dayName} ${entry.dateString}",
                                color = palette.textMuted,
                                fontSize = 11.sp
                            )
                        }
                    }

                    if (entry.changeType != ChangeType.NONE) {
                        SemanticBadge(
                            label = badgeStyle.labelHe,
                            fg = badgeStyle.fg,
                            bg = badgeStyle.bg
                        )
                    }
                }

                // Main Content by Type
                val displaySubject = entry.subject.ifBlank {
                    entry.baselineSubject.ifBlank { entry.title }
                }

                when (entry.changeType) {
                    ChangeType.CANCELLATION -> {
                        Text(
                            text = "ביטול שיעור: $displaySubject",
                            color = palette.cancelFg,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        val cancelledTeacher = entry.originalTeacher
                            .ifBlank { entry.teacher }
                            .ifBlank { entry.baselineTeacher }
                        if (cancelledTeacher.isNotBlank()) {
                            Text(
                                text = "מורה: $cancelledTeacher",
                                color = palette.textSecondary,
                                fontSize = 13.sp,
                                textDecoration = TextDecoration.LineThrough
                            )
                        }
                        if (entry.baselineRoom.isNotBlank() || entry.room.isNotBlank()) {
                            Text(
                                text = "חדר מקורי: ${entry.room.ifBlank { entry.baselineRoom }}",
                                color = palette.textMuted,
                                fontSize = 12.sp
                            )
                        }
                    }

                    ChangeType.SUBSTITUTION -> {
                        Text(
                            text = displaySubject.ifBlank { "שיעור עם מילוי מקום" },
                            color = palette.textPrimary,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        val orig = entry.originalTeacher.ifBlank { entry.baselineTeacher }
                        val sub = entry.substituteTeacher.ifBlank { entry.teacher }
                        Surface(
                            color = palette.subBg,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, palette.subFg.copy(alpha = 0.35f))
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                if (orig.isNotBlank() && sub.isNotBlank()) {
                                    Text(
                                        text = "מורה מחליף: $sub (במקום $orig)",
                                        color = palette.subFg,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp
                                    )
                                } else {
                                    Text(
                                        text = "החלפת מורה: ${entry.title.ifBlank { "$orig -> $sub" }}",
                                        color = palette.subFg,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 13.sp
                                    )
                                }
                                val activeRoom = entry.room.ifBlank { entry.baselineRoom }
                                if (activeRoom.isNotBlank()) {
                                    Text(
                                        text = "חדר: $activeRoom",
                                        color = palette.textPrimary,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                }
                            }
                        }
                    }

                    ChangeType.EXAM -> {
                        Text(
                            text = displaySubject,
                            color = palette.examFg,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        if (entry.title.isNotBlank() && entry.title != displaySubject) {
                            Text(
                                text = entry.title,
                                color = palette.textPrimary,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium
                            )
                        }
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            if (entry.teacher.isNotBlank()) {
                                Text(
                                    text = "מורה/קבוצה: ${entry.teacher}",
                                    color = palette.textSecondary,
                                    fontSize = 12.sp
                                )
                            }
                            if (entry.room.isNotBlank()) {
                                Text(
                                    text = "חדר: ${entry.room}",
                                    color = palette.textSecondary,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    ChangeType.EVENT -> {
                        Text(
                            text = entry.title.ifBlank { displaySubject },
                            color = palette.eventFg,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        if (entry.subject.isNotBlank() && entry.subject != entry.title) {
                            Text(
                                text = entry.subject,
                                color = palette.textSecondary,
                                fontSize = 13.sp
                            )
                        }
                        if (entry.targetClasses.isNotBlank()) {
                            Text(
                                text = "כיתות: ${entry.targetClasses}",
                                color = palette.textMuted,
                                fontSize = 12.sp
                            )
                        }
                    }

                    else -> {
                        Text(
                            text = displaySubject,
                            color = palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 15.sp
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val teacherName = entry.teacher.ifBlank { entry.baselineTeacher }
                            if (teacherName.isNotBlank()) {
                                Text(
                                    text = "מורה: $teacherName",
                                    color = palette.textSecondary,
                                    fontSize = 13.sp
                                )
                            }
                            val roomName = entry.room.ifBlank { entry.baselineRoom }
                            if (roomName.isNotBlank()) {
                                Surface(
                                    color = palette.cardElevated,
                                    shape = RoundedCornerShape(6.dp)
                                ) {
                                    Text(
                                        text = "חדר $roomName",
                                        color = palette.textSecondary,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ScheduleChangeCard(
    item: ScheduleChangeItem,
    onClick: () -> Unit
) {
    val palette = LocalTechniPalette.current
    val isCancel = item.changeType == ChangeType.CANCELLATION
    val accentColor = if (isCancel) palette.cancelFg else palette.subFg
    val bgTint = if (isCancel) {
        palette.cancelBg.copy(alpha = if (palette.isDark) 0.45f else 0.6f)
    } else {
        palette.subBg.copy(alpha = if (palette.isDark) 0.45f else 0.6f)
    }

    Surface(
        color = bgTint,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.3.dp, accentColor.copy(alpha = 0.6f)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            Box(
                modifier = Modifier
                    .width(6.dp)
                    .fillMaxHeight()
                    .background(accentColor)
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = buildString {
                                if (item.dayName.isNotBlank()) append(item.dayName).append(" ")
                                append(item.dateString)
                            },
                            color = palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                        Surface(
                            color = palette.cardElevated,
                            shape = RoundedCornerShape(6.dp)
                        ) {
                            Text(
                                text = "שעה ${item.hour}",
                                color = palette.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp,
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                            )
                        }
                        if (item.startTime.isNotBlank()) {
                            Text(
                                text = "${item.startTime} - ${item.endTime}",
                                color = palette.textSecondary,
                                fontSize = 11.sp
                            )
                        }
                    }

                    ChangeTypeBadge(type = item.changeType)
                }

                if (isCancel) {
                    Text(
                        text = if (item.subject.isNotBlank()) "ביטול שיעור: ${item.subject}" else "ביטול שיעור",
                        color = palette.cancelFg,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 15.sp
                    )
                    if (item.originalTeacher.isNotBlank()) {
                        Text(
                            text = "מורה: ${item.originalTeacher}",
                            color = palette.textSecondary,
                            fontSize = 13.sp
                        )
                    }
                } else {
                    Text(
                        text = item.subject.ifBlank { "החלפת מורה / מילוי מקום" },
                        color = palette.textPrimary,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 15.sp
                    )
                    val subLine = when {
                        item.originalTeacher.isNotBlank() && item.substituteTeacher.isNotBlank() ->
                            "מורה מחליף: ${item.substituteTeacher} (במקום ${item.originalTeacher})"
                        item.substituteTeacher.isNotBlank() ->
                            "מורה מחליף: ${item.substituteTeacher}"
                        item.originalTeacher.isNotBlank() ->
                            "מורה: ${item.originalTeacher}"
                        else -> ""
                    }
                    if (subLine.isNotBlank()) {
                        Text(
                            text = subLine,
                            color = palette.subFg,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                }

                if (item.room.isNotBlank()) {
                    Text(
                        text = "חדר: ${item.room}",
                        color = palette.textPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                if (item.description.isNotBlank()) {
                    Text(
                        text = item.description,
                        color = palette.textSecondary,
                        fontSize = 12.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
fun ExamCard(
    exam: ExamItem,
    onClick: () -> Unit
) {
    val palette = LocalTechniPalette.current
    Surface(
        color = palette.card,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.3.dp, palette.examFg.copy(alpha = 0.55f)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            Box(
                modifier = Modifier
                    .width(6.dp)
                    .fillMaxHeight()
                    .background(palette.examFg)
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(13.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Row 1: Day & Date + Days-Until Badge
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        SemanticBadge(
                            label = "מבחן",
                            fg = palette.examFg,
                            bg = palette.examBg
                        )
                        Text(
                            text = buildString {
                                if (exam.dayName.isNotBlank()) append(exam.dayName).append(" • ")
                                append(exam.dateString)
                            },
                            color = palette.textPrimary,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 14.sp
                        )
                    }
                    DaysUntilBadge(daysUntil = exam.daysUntil)
                }

                // Row 2: Subject & What the exam is (full exam title/topic)
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text(
                        text = "מקצוע: ${exam.subject.ifBlank { exam.examTitle }}",
                        color = palette.examFg,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "פירוט המבחן: ${exam.examTitle}",
                        color = palette.textPrimary,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp
                    )
                }

                // Row 3: Time & Lesson Hours box
                Surface(
                    color = palette.cardElevated,
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        val hoursLabel = if (exam.endHour > exam.startHour) {
                            "שעות לימוד: ${exam.startHour} עד ${exam.endHour}"
                        } else {
                            "שעת לימוד: ${exam.startHour}"
                        }
                        Text(
                            text = hoursLabel,
                            color = palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                        val timeRange = if (exam.startTime.isNotBlank() && exam.endTime.isNotBlank()) {
                            "${exam.startTime} - ${exam.endTime}"
                        } else {
                            exam.startTime
                        }
                        if (timeRange.isNotBlank()) {
                            Text(
                                text = "שעה: $timeRange",
                                color = palette.accent,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }
                }

                // Row 4: Teacher group, room, target classes
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (exam.teacherGroup.isNotBlank()) {
                        Text(
                            text = "קבוצה/מורה: ${exam.teacherGroup}",
                            color = palette.textSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                    if (exam.room.isNotBlank()) {
                        Text(
                            text = "חדר: ${exam.room}",
                            color = palette.textPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                if (exam.targetClasses.isNotBlank()) {
                    Text(
                        text = "כיתות: ${exam.targetClasses}",
                        color = palette.textMuted,
                        fontSize = 11.sp
                    )
                }
            }
        }
    }
}

@Composable
fun EventCard(
    event: CalendarEntry,
    onClick: () -> Unit
) {
    val palette = LocalTechniPalette.current
    Surface(
        color = palette.card,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.2.dp, palette.eventFg.copy(alpha = 0.5f)),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(IntrinsicSize.Min)
        ) {
            Box(
                modifier = Modifier
                    .width(6.dp)
                    .fillMaxHeight()
                    .background(palette.eventFg)
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        SemanticBadge(
                            label = "אירוע",
                            fg = palette.eventFg,
                            bg = palette.eventBg
                        )
                        Text(
                            text = buildString {
                                if (event.dayName.isNotBlank()) append(event.dayName).append(" • ")
                                append(event.dateString)
                            },
                            color = palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                    }
                    event.daysUntil?.let { DaysUntilBadge(daysUntil = it) }
                }

                Text(
                    text = event.title.ifBlank { event.subject },
                    color = palette.textPrimary,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp
                )

                val hoursText = if (event.endHour > event.startHour) {
                    "שעות ${event.startHour}–${event.endHour} (${event.startTime} - ${event.endTime})"
                } else {
                    "שעה ${event.hour} (${event.startTime} - ${event.endTime})"
                }
                Text(
                    text = hoursText,
                    color = palette.textSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )

                if (event.targetClasses.isNotBlank()) {
                    Text(
                        text = "כיתות: ${event.targetClasses}",
                        color = palette.textMuted,
                        fontSize = 12.sp
                    )
                }
            }
        }
    }
}

@Composable
private fun DetailFieldRow(label: String, value: String, highlightColor: Color? = null) {
    if (value.isBlank()) return
    val palette = LocalTechniPalette.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp)
    ) {
        Text(
            text = label,
            color = palette.textMuted,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium
        )
        Text(
            text = value,
            color = highlightColor ?: palette.textPrimary,
            fontSize = 15.sp,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
fun ItemDetailDialog(
    item: SelectedDetailItem,
    onDismiss: () -> Unit
) {
    val palette = LocalTechniPalette.current
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = palette.card,
            shape = RoundedCornerShape(20.dp),
            border = BorderStroke(1.5.dp, palette.cardBorder),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 24.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    when (item) {
                        is SelectedDetailItem.EntryDetail -> ChangeTypeBadge(item.entry.changeType)
                        is SelectedDetailItem.ChangeDetail -> ChangeTypeBadge(item.change.changeType)
                        is SelectedDetailItem.ExamDetail -> SemanticBadge(
                            label = "לוח מבחנים",
                            fg = palette.examFg,
                            bg = palette.examBg
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "סגור",
                            tint = palette.textSecondary
                        )
                    }
                }

                when (item) {
                    is SelectedDetailItem.EntryDetail -> {
                        val e = item.entry
                        val mainHeading = e.subject.ifBlank { e.title.ifBlank { e.baselineSubject } }
                        Text(
                            text = mainHeading.ifBlank { "פרטי פריט במערכת" },
                            color = palette.textPrimary,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        HorizontalDivider(color = palette.cardBorder)

                        DetailFieldRow(
                            label = "יום ותאריך",
                            value = listOf(e.dayName, e.dateString).filter { it.isNotBlank() }.joinToString(" • ")
                        )
                        val hoursVal = if (e.endHour > e.startHour) {
                            "שעות ${e.startHour} עד ${e.endHour} (${e.startTime} - ${e.endTime})"
                        } else {
                            "שעה ${e.hour} (${e.startTime} - ${e.endTime})"
                        }
                        DetailFieldRow(label = "שעת לימוד וזמן", value = hoursVal)
                        DetailFieldRow(label = "מקצוע", value = e.subject.ifBlank { e.baselineSubject })
                        if (e.title.isNotBlank() && e.title != e.subject) {
                            DetailFieldRow(label = "פירוט / כותרת", value = e.title)
                        }
                        if (e.changeType == ChangeType.SUBSTITUTION) {
                            DetailFieldRow(
                                label = "מורה מחליף (מילוי מקום)",
                                value = e.substituteTeacher.ifBlank { e.teacher },
                                highlightColor = palette.subFg
                            )
                            DetailFieldRow(
                                label = "מורה מקורי",
                                value = e.originalTeacher.ifBlank { e.baselineTeacher }
                            )
                        } else if (e.changeType == ChangeType.CANCELLATION) {
                            DetailFieldRow(
                                label = "סטטוס שיעור",
                                value = "השיעור מבוטל",
                                highlightColor = palette.cancelFg
                            )
                            DetailFieldRow(
                                label = "מורה",
                                value = e.originalTeacher.ifBlank { e.teacher.ifBlank { e.baselineTeacher } }
                            )
                        } else {
                            DetailFieldRow(
                                label = "מורה / קבוצה",
                                value = e.teacher.ifBlank { e.baselineTeacher }
                            )
                        }
                        DetailFieldRow(label = "חדר", value = e.room.ifBlank { e.baselineRoom })
                        if (e.baselineSubject.isNotBlank() && e.changeType != ChangeType.NONE) {
                            val baselineSummary = buildString {
                                append(e.baselineSubject)
                                if (e.baselineTeacher.isNotBlank()) append(" • ").append(e.baselineTeacher)
                                if (e.baselineRoom.isNotBlank()) append(" • חדר ").append(e.baselineRoom)
                            }
                            DetailFieldRow(label = "שיעור קבוע במערכת", value = baselineSummary)
                        }
                        DetailFieldRow(label = "כיתות משתתפות", value = e.targetClasses)
                        DetailFieldRow(label = "הודעה מלאה מהמערכת", value = e.rawText)
                    }

                    is SelectedDetailItem.ChangeDetail -> {
                        val c = item.change
                        val heading = if (c.changeType == ChangeType.CANCELLATION) {
                            "ביטול שיעור: ${c.subject}"
                        } else {
                            "החלפת מורה: ${c.subject.ifBlank { "מילוי מקום" }}"
                        }
                        Text(
                            text = heading,
                            color = palette.textPrimary,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        HorizontalDivider(color = palette.cardBorder)

                        DetailFieldRow(
                            label = "יום ותאריך",
                            value = listOf(c.dayName, c.dateString).filter { it.isNotBlank() }.joinToString(" • ")
                        )
                        DetailFieldRow(
                            label = "שעת לימוד וזמן",
                            value = "שעה ${c.hour} (${c.startTime} - ${c.endTime})"
                        )
                        DetailFieldRow(label = "מקצוע", value = c.subject)
                        if (c.changeType == ChangeType.SUBSTITUTION) {
                            DetailFieldRow(
                                label = "מורה מחליף",
                                value = c.substituteTeacher,
                                highlightColor = palette.subFg
                            )
                            DetailFieldRow(label = "מורה מקורי", value = c.originalTeacher)
                        } else {
                            DetailFieldRow(
                                label = "מורה",
                                value = c.originalTeacher,
                                highlightColor = palette.cancelFg
                            )
                        }
                        DetailFieldRow(label = "חדר", value = c.room)
                        DetailFieldRow(label = "פירוט מלא", value = c.description)
                    }

                    is SelectedDetailItem.ExamDetail -> {
                        val ex = item.exam
                        Text(
                            text = ex.subject.ifBlank { ex.examTitle },
                            color = palette.examFg,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        HorizontalDivider(color = palette.cardBorder)

                        DetailFieldRow(
                            label = "יום ותאריך המבחן",
                            value = listOf(ex.dayName, ex.dateString).filter { it.isNotBlank() }.joinToString(" • ")
                        )
                        val hoursVal = if (ex.endHour > ex.startHour) {
                            "משיעור ${ex.startHour} עד שיעור ${ex.endHour} (${ex.startTime} - ${ex.endTime})"
                        } else {
                            "שיעור ${ex.startHour} (${ex.startTime} - ${ex.endTime})"
                        }
                        DetailFieldRow(label = "שעה ושעות לימוד", value = hoursVal)
                        DetailFieldRow(label = "מקצוע", value = ex.subject)
                        DetailFieldRow(label = "מה המבחן (נושא ופירוט)", value = ex.examTitle)
                        DetailFieldRow(label = "קבוצה / מורה", value = ex.teacherGroup)
                        DetailFieldRow(label = "חדר בחינה", value = ex.room)
                        DetailFieldRow(label = "כיתות נבחנות", value = ex.targetClasses)
                        DetailFieldRow(label = "טקסט מקורי מלוח המבחנים", value = ex.rawText)
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = palette.accent,
                        contentColor = palette.accentOn
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "סגור",
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ClassPickerDialog(
    classes: List<SchoolClass>,
    selectedClsId: Int,
    onSelectClass: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalTechniPalette.current
    val grouped = remember(classes) {
        classes.groupBy { it.grade }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = palette.card,
            shape = RoundedCornerShape(20.dp),
            border = BorderStroke(1.5.dp, palette.cardBorder),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 28.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "בחירת כיתה (ט' – יב')",
                        color = palette.textPrimary,
                        fontSize = 19.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "סגור",
                            tint = palette.textSecondary
                        )
                    }
                }

                HorizontalDivider(color = palette.cardBorder)

                grouped.forEach { (grade, gradeClasses) ->
                    Text(
                        text = "שכבה $grade",
                        color = palette.accent,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold
                    )
                    FlowRow(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        gradeClasses.forEach { schoolClass ->
                            val isSelected = schoolClass.clsId == selectedClsId
                            Surface(
                                color = if (isSelected) palette.accent else palette.cardElevated,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (isSelected) palette.accent else palette.cardBorder
                                ),
                                modifier = Modifier.clickable {
                                    onSelectClass(schoolClass.clsId)
                                    onDismiss()
                                }
                            ) {
                                Text(
                                    text = schoolClass.displayName,
                                    color = if (isSelected) palette.accentOn else palette.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    val palette = LocalTechniPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCheckedChange(!checked) }
            .padding(vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
            Text(
                text = title,
                color = palette.textPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp
            )
            Text(
                text = subtitle,
                color = palette.textSecondary,
                fontSize = 12.sp
            )
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = palette.accentOn,
                checkedTrackColor = palette.accent
            )
        )
    }
}

@Composable
fun SettingsDialog(
    settings: UserSettings,
    selectedClass: SchoolClass?,
    onUpdateSettings: ((UserSettings) -> UserSettings) -> Unit,
    onOpenClassPicker: () -> Unit,
    onSendTestNotification: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalTechniPalette.current
    var testSentBanner by remember { mutableStateOf(false) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            color = palette.card,
            shape = RoundedCornerShape(22.dp),
            border = BorderStroke(1.5.dp, palette.cardBorder),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 22.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Header
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Settings,
                            contentDescription = null,
                            tint = palette.accent
                        )
                        Text(
                            text = "הגדרות techniwhen",
                            color = palette.textPrimary,
                            fontSize = 19.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(
                            imageVector = Icons.Default.Close,
                            contentDescription = "סגור",
                            tint = palette.textSecondary
                        )
                    }
                }

                HorizontalDivider(color = palette.cardBorder)

                // Section 1: Theme Selector (Black, White, Catppuccin Latte, Frappé, Macchiato, Mocha)
                Text(
                    text = "ערכת נושא (Theme)",
                    color = palette.accent,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    AppThemeOption.values().forEach { option ->
                        val optPalette = paletteForTheme(option)
                        val isSelected = settings.theme == option
                        Surface(
                            color = if (isSelected) palette.accentContainer else palette.cardElevated,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(
                                width = if (isSelected) 1.6.dp else 1.dp,
                                color = if (isSelected) palette.accent else palette.cardBorder
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    onUpdateSettings { it.copy(theme = option) }
                                }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    // Theme color swatch preview dots
                                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                        listOf(
                                            optPalette.background,
                                            optPalette.accent,
                                            optPalette.cancelFg,
                                            optPalette.subFg
                                        ).forEach { swatchColor ->
                                            Box(
                                                modifier = Modifier
                                                    .size(14.dp)
                                                    .clip(CircleShape)
                                                    .background(swatchColor)
                                                    .border(0.8.dp, optPalette.cardBorder, CircleShape)
                                            )
                                        }
                                    }
                                    Text(
                                        text = option.displayNameHe,
                                        color = palette.textPrimary,
                                        fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.Medium,
                                        fontSize = 14.sp
                                    )
                                }
                                if (isSelected) {
                                    Icon(
                                        imageVector = Icons.Default.Check,
                                        contentDescription = "נבחר",
                                        tint = palette.accent,
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }
                        }
                    }
                }

                HorizontalDivider(color = palette.cardBorder)

                // Section 2: Class & Schedule Display
                Text(
                    text = "כיתה ותצוגת מערכת",
                    color = palette.accent,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            text = "כיתה נבחרת",
                            color = palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp
                        )
                        Text(
                            text = selectedClass?.displayName ?: "כיתה #${settings.selectedClsId}",
                            color = palette.textSecondary,
                            fontSize = 12.sp
                        )
                    }
                    OutlinedButton(
                        onClick = onOpenClassPicker,
                        border = BorderStroke(1.dp, palette.accent)
                    ) {
                        Text(
                            text = "החלף כיתה",
                            color = palette.accent,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                SettingsSwitchRow(
                    title = "עדכון אוטומטי כל 5 דקות",
                    subtitle = "בדיקת שינויים, ביטולים ומבחנים ברקע ושמירה למצב לא מקוון",
                    checked = settings.autoSyncFiveMinutes,
                    onCheckedChange = { enabled ->
                        onUpdateSettings { it.copy(autoSyncFiveMinutes = enabled) }
                    }
                )

                SettingsSwitchRow(
                    title = "הצג שעה 0 (07:25 - 08:10)",
                    subtitle = "הצגת שעת אפס בטבלת המערכת היומית והשבועית",
                    checked = settings.showZeroHour,
                    onCheckedChange = { show ->
                        onUpdateSettings { it.copy(showZeroHour = show) }
                    }
                )

                SettingsSwitchRow(
                    title = "הצג כיתות מכללה (יג' – יד')",
                    subtitle = "הוספת שכבות יג'-יד' לבורר הכיתות (ברירת מחדל: ט' עד יב')",
                    checked = settings.showCollegeClasses,
                    onCheckedChange = { show ->
                        onUpdateSettings { it.copy(showCollegeClasses = show) }
                    }
                )

                HorizontalDivider(color = palette.cardBorder)

                // Section 3: Notifications & Test Notification Button
                Text(
                    text = "התראות ותזכורות",
                    color = palette.accent,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )

                SettingsSwitchRow(
                    title = "התראות על שינויים במערכת",
                    subtitle = "קבלת התראה על ביטולי שיעורים והחלפות מורה בכיתה שלך",
                    checked = settings.notifyChanges,
                    onCheckedChange = { notify ->
                        onUpdateSettings { it.copy(notifyChanges = notify) }
                    }
                )

                SettingsSwitchRow(
                    title = "תזכורת שבוע לפני מבחן",
                    subtitle = "התראה 7 ימים לפני מבחן עם יום, שעה, מקצוע ופירוט המבחן",
                    checked = settings.notifyExamsWeek,
                    onCheckedChange = { notify ->
                        onUpdateSettings { it.copy(notifyExamsWeek = notify) }
                    }
                )

                OutlinedButton(
                    onClick = {
                        onSendTestNotification()
                        testSentBanner = true
                    },
                    border = BorderStroke(1.2.dp, palette.accent),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(
                        imageVector = Icons.Default.Notifications,
                        contentDescription = null,
                        tint = palette.accent,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "שלח התראת בדיקה (שינוי + מבחן)",
                        color = palette.accent,
                        fontWeight = FontWeight.Bold
                    )
                }

                if (testSentBanner) {
                    Surface(
                        color = palette.subBg,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.dp, palette.subFg.copy(alpha = 0.4f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "נשלחו התראות בדיקה לוילון ההתראות של המכשיר!",
                            color = palette.subFg,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = palette.accent,
                        contentColor = palette.accentOn
                    ),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "שמור וסגור",
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                }
            }
        }
    }
}
