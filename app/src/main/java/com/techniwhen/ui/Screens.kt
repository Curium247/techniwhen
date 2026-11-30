package com.techniwhen.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.techniwhen.data.CalendarEntry
import com.techniwhen.data.ChangeType
import com.techniwhen.data.ClassScheduleBundle
import com.techniwhen.data.DayColumn
import com.techniwhen.data.ExamItem
import com.techniwhen.data.ScheduleChangeItem
import com.techniwhen.data.SchoolClass
import com.techniwhen.data.SyncState
import com.techniwhen.data.UserSettings
import java.util.Calendar

enum class MainNavTab(val titleHe: String) {
    CALENDAR("מערכת ויומן"),
    CHANGES("שינויים"),
    EXAMS("מבחנים"),
    EVENTS("אירועים")
}

private enum class CalendarFilter(val labelHe: String) {
    ALL("הכל"),
    CHANGES_ONLY("ביטולים והחלפות"),
    EXAMS_AND_EVENTS("מבחנים ואירועים")
}

private enum class ChangesSubFilter(val labelHe: String) {
    ALL("כל השינויים"),
    CANCELLATIONS("ביטולים בשיעורים"),
    SUBSTITUTIONS("החלפות מורה")
}

@Composable
fun TechniWhenMainScreen(
    settings: UserSettings,
    bundle: ClassScheduleBundle?,
    syncState: SyncState,
    availableClasses: List<SchoolClass>,
    onSelectClass: (Int) -> Unit,
    onUpdateSettings: ((UserSettings) -> UserSettings) -> Unit,
    onRefresh: () -> Unit,
    onSendTestNotification: () -> Unit
) {
    val palette = LocalTechniPalette.current
    var activeTab by remember { mutableStateOf(MainNavTab.CALENDAR) }
    var showClassPicker by remember { mutableStateOf(false) }
    var showSettings by remember { mutableStateOf(false) }
    var selectedDetail by remember { mutableStateOf<SelectedDetailItem?>(null) }

    val visibleClasses = remember(availableClasses, settings.showCollegeClasses) {
        if (settings.showCollegeClasses) {
            availableClasses
        } else {
            val highSchool = availableClasses.filter { it.isHighSchool }
            highSchool.ifEmpty { availableClasses }
        }
    }
    val selectedClass = remember(availableClasses, settings.selectedClsId) {
        availableClasses.find { it.clsId == settings.selectedClsId }
    }

    // Collect combined changes (flatChanges + any in-grid cancellations/substitutions)
    val allChanges = remember(bundle) {
        mergeAllChanges(bundle)
    }

    Scaffold(
        containerColor = palette.background,
        topBar = {
            Column {
                TechniTopBar(
                    selectedClass = selectedClass,
                    isSyncing = syncState.isSyncing,
                    onOpenClassPicker = { showClassPicker = true },
                    onRefresh = onRefresh,
                    onOpenSettings = { showSettings = true }
                )
                GradeAndClassQuickBar(
                    classes = visibleClasses,
                    selectedClsId = settings.selectedClsId,
                    onSelectClass = onSelectClass
                )
                SyncStatusBanner(
                    bundle = bundle,
                    syncState = syncState,
                    autoSyncEnabled = settings.autoSyncFiveMinutes,
                    onRetry = onRefresh
                )
            }
        },
        bottomBar = {
            NavigationBar(
                containerColor = palette.topBar,
                tonalElevation = 4.dp
            ) {
                val navItems = listOf(
                    Triple(MainNavTab.CALENDAR, Icons.Default.DateRange, null),
                    Triple(MainNavTab.CHANGES, Icons.Default.Notifications, allChanges.size.takeIf { it > 0 }),
                    Triple(MainNavTab.EXAMS, Icons.Default.Star, bundle?.exams?.size?.takeIf { it > 0 }),
                    Triple(MainNavTab.EVENTS, Icons.Default.Info, bundle?.events?.size?.takeIf { it > 0 })
                )
                navItems.forEach { (tab, icon, count) ->
                    val selected = activeTab == tab
                    NavigationBarItem(
                        selected = selected,
                        onClick = { activeTab = tab },
                        icon = {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = icon,
                                    contentDescription = tab.titleHe
                                )
                                if (count != null) {
                                    Surface(
                                        color = if (selected) palette.accent else palette.cardElevated,
                                        shape = CircleShape
                                    ) {
                                        Text(
                                            text = count.toString(),
                                            color = if (selected) palette.accentOn else palette.textPrimary,
                                            fontSize = 10.sp,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 1.dp)
                                        )
                                    }
                                }
                            }
                        },
                        label = {
                            Text(
                                text = tab.titleHe,
                                fontWeight = if (selected) FontWeight.ExtraBold else FontWeight.Medium,
                                fontSize = 12.sp
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = palette.accent,
                            selectedTextColor = palette.accent,
                            indicatorColor = palette.accentContainer,
                            unselectedIconColor = palette.textSecondary,
                            unselectedTextColor = palette.textSecondary
                        )
                    )
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when (activeTab) {
                MainNavTab.CALENDAR -> CalendarScheduleTab(
                    bundle = bundle,
                    showZeroHour = settings.showZeroHour,
                    onSelectEntry = { selectedDetail = SelectedDetailItem.EntryDetail(it) }
                )

                MainNavTab.CHANGES -> ChangesTab(
                    changes = allChanges,
                    classDisplayName = selectedClass?.displayName ?: bundle?.classDisplayName ?: "",
                    onSelectChange = { selectedDetail = SelectedDetailItem.ChangeDetail(it) }
                )

                MainNavTab.EXAMS -> ExamsTab(
                    exams = bundle?.exams ?: emptyList(),
                    classDisplayName = selectedClass?.displayName ?: bundle?.classDisplayName ?: "",
                    onSelectExam = { selectedDetail = SelectedDetailItem.ExamDetail(it) }
                )

                MainNavTab.EVENTS -> EventsTab(
                    events = bundle?.events ?: emptyList(),
                    messages = bundle?.generalMessages ?: emptyList(),
                    onSelectEvent = { selectedDetail = SelectedDetailItem.EntryDetail(it) }
                )
            }
        }
    }

    if (showClassPicker) {
        ClassPickerDialog(
            classes = visibleClasses,
            selectedClsId = settings.selectedClsId,
            onSelectClass = onSelectClass,
            onDismiss = { showClassPicker = false }
        )
    }

    if (showSettings) {
        SettingsDialog(
            settings = settings,
            selectedClass = selectedClass,
            onUpdateSettings = onUpdateSettings,
            onOpenClassPicker = {
                showSettings = false
                showClassPicker = true
            },
            onSendTestNotification = onSendTestNotification,
            onDismiss = { showSettings = false }
        )
    }

    selectedDetail?.let { detailItem ->
        ItemDetailDialog(
            item = detailItem,
            onDismiss = { selectedDetail = null }
        )
    }
}

private fun mergeAllChanges(bundle: ClassScheduleBundle?): List<ScheduleChangeItem> {
    if (bundle == null) return emptyList()
    val result = mutableListOf<ScheduleChangeItem>()
    val seenKeys = mutableSetOf<String>()

    // 1. Add flatChanges first
    bundle.flatChanges.forEach { item ->
        val key = "${item.dateString}_${item.hour}_${item.changeType}"
        if (seenKeys.add(key)) {
            result.add(item)
        }
    }

    // 2. Also include any in-grid CANCELLATION or SUBSTITUTION entries from current & next week
    val allDays = bundle.currentWeekDays + bundle.nextWeekDays
    allDays.forEach { day ->
        day.entries.forEach { entry ->
            if (entry.changeType == ChangeType.CANCELLATION || entry.changeType == ChangeType.SUBSTITUTION) {
                val dateStr = entry.dateString.ifBlank { day.fullDate.ifBlank { day.dateShort } }
                val key = "${dateStr}_${entry.hour}_${entry.changeType}"
                if (seenKeys.add(key)) {
                    result.add(
                        ScheduleChangeItem(
                            id = entry.id,
                            dateString = dateStr,
                            dayName = entry.dayName.ifBlank { day.dayName },
                            hour = entry.hour,
                            startTime = entry.startTime,
                            endTime = entry.endTime,
                            changeType = entry.changeType,
                            subject = entry.subject.ifBlank { entry.baselineSubject },
                            originalTeacher = entry.originalTeacher.ifBlank {
                                entry.baselineTeacher.ifBlank { entry.teacher }
                            },
                            substituteTeacher = entry.substituteTeacher,
                            room = entry.room.ifBlank { entry.baselineRoom },
                            description = entry.rawText.ifBlank { entry.title }
                        )
                    )
                }
            }
        }
    }
    return result
}

private fun defaultDayIndex(): Int {
    val dow = Calendar.getInstance().get(Calendar.DAY_OF_WEEK)
    // Calendar.SUNDAY = 1 .. FRIDAY = 6, SATURDAY = 7
    return when (dow) {
        Calendar.SUNDAY -> 0
        Calendar.MONDAY -> 1
        Calendar.TUESDAY -> 2
        Calendar.WEDNESDAY -> 3
        Calendar.THURSDAY -> 4
        Calendar.FRIDAY -> 5
        else -> 0 // On Saturday show Sunday (start of school week)
    }
}

@Composable
private fun CalendarScheduleTab(
    bundle: ClassScheduleBundle?,
    showZeroHour: Boolean,
    onSelectEntry: (CalendarEntry) -> Unit
) {
    val palette = LocalTechniPalette.current
    var weekIndex by remember { mutableIntStateOf(0) } // 0 = current week, 1 = next week
    // selectedDayIndex: 0..5 for Sunday..Friday, or -1 for "כל השבוע" (All Week)
    var selectedDayIndex by remember { mutableIntStateOf(defaultDayIndex()) }
    var activeFilter by remember { mutableStateOf(CalendarFilter.ALL) }

    val weekDays: List<DayColumn> = remember(bundle, weekIndex) {
        if (weekIndex == 0) {
            bundle?.currentWeekDays ?: emptyList()
        } else {
            bundle?.nextWeekDays?.ifEmpty { bundle.currentWeekDays } ?: emptyList()
        }
    }

    // Count cancellations & substitutions in this week
    val weekCancelCount = remember(weekDays) {
        weekDays.sumOf { d -> d.entries.count { it.changeType == ChangeType.CANCELLATION } }
    }
    val weekSubCount = remember(weekDays) {
        weekDays.sumOf { d -> d.entries.count { it.changeType == ChangeType.SUBSTITUTION } }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Control bar: Week switcher + Filter chips + Day tabs
        Surface(
            color = palette.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                // Row 1: Week switcher ("השבוע" / "שבוע הבא") + Quick week change summary pills
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf(0 to "השבוע", 1 to "שבוע הבא").forEach { (idx, label) ->
                            val isSelected = weekIndex == idx
                            Surface(
                                color = if (isSelected) palette.accent else palette.card,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(
                                    1.dp,
                                    if (isSelected) palette.accent else palette.cardBorder
                                ),
                                modifier = Modifier.clickable { weekIndex = idx }
                            ) {
                                Text(
                                    text = label,
                                    color = if (isSelected) palette.accentOn else palette.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                                )
                            }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (weekCancelCount > 0) {
                            SemanticBadge(
                                label = "$weekCancelCount ביטולים",
                                fg = palette.cancelFg,
                                bg = palette.cancelBg
                            )
                        }
                        if (weekSubCount > 0) {
                            SemanticBadge(
                                label = "$weekSubCount החלפות",
                                fg = palette.subFg,
                                bg = palette.subBg
                            )
                        }
                    }
                }

                // Row 2: Day selector tabs (יום א' .. יום ו' + כל השבוע)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    // "כל השבוע" chip
                    val isAllWeek = selectedDayIndex == -1
                    Surface(
                        color = if (isAllWeek) palette.accent else palette.card,
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(
                            1.dp,
                            if (isAllWeek) palette.accent else palette.cardBorder
                        ),
                        modifier = Modifier.clickable { selectedDayIndex = -1 }
                    ) {
                        Text(
                            text = "כל השבוע",
                            color = if (isAllWeek) palette.accentOn else palette.textPrimary,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp)
                        )
                    }

                    weekDays.forEach { dayCol ->
                        val isSelected = selectedDayIndex == dayCol.dayIndex
                        val hasCancel = dayCol.entries.any { it.changeType == ChangeType.CANCELLATION }
                        val hasSub = dayCol.entries.any { it.changeType == ChangeType.SUBSTITUTION }
                        val hasExam = dayCol.entries.any { it.changeType == ChangeType.EXAM }

                        Surface(
                            color = if (isSelected) palette.accentContainer else palette.card,
                            shape = RoundedCornerShape(10.dp),
                            border = BorderStroke(
                                width = if (isSelected) 1.5.dp else 1.dp,
                                color = if (isSelected) palette.accent else palette.cardBorder
                            ),
                            modifier = Modifier.clickable { selectedDayIndex = dayCol.dayIndex }
                        ) {
                            Column(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                Text(
                                    text = dayCol.dayName,
                                    color = if (isSelected) palette.accent else palette.textPrimary,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                                ) {
                                    if (dayCol.dateShort.isNotBlank()) {
                                        Text(
                                            text = dayCol.dateShort,
                                            color = palette.textSecondary,
                                            fontSize = 10.sp
                                        )
                                    }
                                    if (hasCancel) {
                                        Surface(
                                            color = palette.cancelFg,
                                            shape = CircleShape,
                                            modifier = Modifier.size(6.dp)
                                        ) {}
                                    }
                                    if (hasSub) {
                                        Surface(
                                            color = palette.subFg,
                                            shape = CircleShape,
                                            modifier = Modifier.size(6.dp)
                                        ) {}
                                    }
                                    if (hasExam) {
                                        Surface(
                                            color = palette.examFg,
                                            shape = CircleShape,
                                            modifier = Modifier.size(6.dp)
                                        ) {}
                                    }
                                }
                            }
                        }
                    }
                }

                // Row 3: Filter chips (הכל / ביטולים והחלפות / מבחנים ואירועים)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    CalendarFilter.values().forEach { filter ->
                        val isSelected = activeFilter == filter
                        Surface(
                            color = if (isSelected) palette.accentContainer else palette.card,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(
                                1.dp,
                                if (isSelected) palette.accent else palette.cardBorder
                            ),
                            modifier = Modifier.clickable { activeFilter = filter }
                        ) {
                            Text(
                                text = filter.labelHe,
                                color = if (isSelected) palette.accent else palette.textSecondary,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                fontSize = 11.sp,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }
        }

        val daysToDisplay = remember(weekDays, selectedDayIndex) {
            if (selectedDayIndex == -1) {
                weekDays
            } else {
                weekDays.filter { it.dayIndex == selectedDayIndex }.ifEmpty { weekDays }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            daysToDisplay.forEach { dayCol ->
                val filteredEntries = dayCol.entries.filter { entry ->
                    val hourOk = showZeroHour || entry.hour != 0 || entry.changeType != ChangeType.NONE
                    val filterOk = when (activeFilter) {
                        CalendarFilter.ALL -> true
                        CalendarFilter.CHANGES_ONLY ->
                            entry.changeType == ChangeType.CANCELLATION || entry.changeType == ChangeType.SUBSTITUTION
                        CalendarFilter.EXAMS_AND_EVENTS ->
                            entry.changeType == ChangeType.EXAM || entry.changeType == ChangeType.EVENT
                    }
                    hourOk && filterOk
                }

                item(key = "header_${weekIndex}_${dayCol.dayIndex}") {
                    DaySectionHeader(dayColumn = dayCol)
                }

                if (dayCol.holidayName.isNotBlank()) {
                    item(key = "holiday_${weekIndex}_${dayCol.dayIndex}") {
                        Surface(
                            color = palette.eventBg,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(1.dp, palette.eventFg.copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "חופשה / מועד מיוחד: ${dayCol.holidayName}",
                                color = palette.eventFg,
                                fontWeight = FontWeight.Bold,
                                fontSize = 13.sp,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                }

                if (filteredEntries.isEmpty()) {
                    item(key = "empty_${weekIndex}_${dayCol.dayIndex}") {
                        EmptySectionCard(
                            message = when (activeFilter) {
                                CalendarFilter.CHANGES_ONLY -> "אין ביטולי שיעורים או החלפות מורה ביום זה"
                                CalendarFilter.EXAMS_AND_EVENTS -> "אין מבחנים או אירועים ביום זה"
                                CalendarFilter.ALL ->
                                    if (dayCol.holidayName.isNotBlank()) "אין שיעורים (${dayCol.holidayName})"
                                    else "אין שיעורים רשומים ליום זה"
                            }
                        )
                    }
                } else {
                    items(
                        items = filteredEntries,
                        key = { "${weekIndex}_${dayCol.dayIndex}_${it.id}" }
                    ) { entry ->
                        CalendarEntryCard(
                            entry = entry,
                            showDayBadge = selectedDayIndex == -1,
                            onClick = { onSelectEntry(entry) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DaySectionHeader(dayColumn: DayColumn) {
    val palette = LocalTechniPalette.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 4.dp, bottom = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = buildString {
                append(dayColumn.dayName)
                val dateStr = dayColumn.fullDate.ifBlank { dayColumn.dateShort }
                if (dateStr.isNotBlank()) append(" • ").append(dateStr)
            },
            color = palette.accent,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp
        )
        Text(
            text = "${dayColumn.entries.size} שעות",
            color = palette.textMuted,
            fontSize = 12.sp
        )
    }
}

@Composable
private fun ChangesTab(
    changes: List<ScheduleChangeItem>,
    classDisplayName: String,
    onSelectChange: (ScheduleChangeItem) -> Unit
) {
    val palette = LocalTechniPalette.current
    var subFilter by remember { mutableStateOf(ChangesSubFilter.ALL) }

    val cancelCount = remember(changes) {
        changes.count { it.changeType == ChangeType.CANCELLATION }
    }
    val subCount = remember(changes) {
        changes.count { it.changeType == ChangeType.SUBSTITUTION }
    }

    val filteredChanges = remember(changes, subFilter) {
        when (subFilter) {
            ChangesSubFilter.ALL -> changes
            ChangesSubFilter.CANCELLATIONS -> changes.filter { it.changeType == ChangeType.CANCELLATION }
            ChangesSubFilter.SUBSTITUTIONS -> changes.filter { it.changeType == ChangeType.SUBSTITUTION }
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Summary header & filter row
        Surface(
            color = palette.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    // Cancellations counter card
                    Surface(
                        color = palette.cancelBg,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, palette.cancelFg.copy(alpha = 0.4f)),
                        modifier = Modifier
                            .weight(1f)
                            .clickable {
                                subFilter = if (subFilter == ChangesSubFilter.CANCELLATIONS) {
                                    ChangesSubFilter.ALL
                                } else {
                                    ChangesSubFilter.CANCELLATIONS
                                }
                            }
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = cancelCount.toString(),
                                color = palette.cancelFg,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 20.sp
                            )
                            Text(
                                text = "ביטולים בשיעורים",
                                color = palette.cancelFg,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }

                    // Substitutions counter card
                    Surface(
                        color = palette.subBg,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, palette.subFg.copy(alpha = 0.4f)),
                        modifier = Modifier
                            .weight(1f)
                            .clickable {
                                subFilter = if (subFilter == ChangesSubFilter.SUBSTITUTIONS) {
                                    ChangesSubFilter.ALL
                                } else {
                                    ChangesSubFilter.SUBSTITUTIONS
                                }
                            }
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = subCount.toString(),
                                color = palette.subFg,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 20.sp
                            )
                            Text(
                                text = "החלפות מורה",
                                color = palette.subFg,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        }
                    }
                }

                // Sub-filter chips
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ChangesSubFilter.values().forEach { filter ->
                        val isSelected = subFilter == filter
                        Surface(
                            color = if (isSelected) palette.accent else palette.card,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(
                                1.dp,
                                if (isSelected) palette.accent else palette.cardBorder
                            ),
                            modifier = Modifier.clickable { subFilter = filter }
                        ) {
                            Text(
                                text = filter.labelHe,
                                color = if (isSelected) palette.accentOn else palette.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (filteredChanges.isEmpty()) {
                item {
                    EmptySectionCard(
                        message = "אין שינויים, ביטולי שיעורים או החלפות מורה כרגע עבור $classDisplayName"
                    )
                }
            } else {
                items(
                    items = filteredChanges,
                    key = { it.id }
                ) { changeItem ->
                    ScheduleChangeCard(
                        item = changeItem,
                        onClick = { onSelectChange(changeItem) }
                    )
                }
            }
        }
    }
}

@Composable
private fun ExamsTab(
    exams: List<ExamItem>,
    classDisplayName: String,
    onSelectExam: (ExamItem) -> Unit
) {
    val palette = LocalTechniPalette.current
    var showOnlyUpcoming by remember { mutableStateOf(false) }

    val displayedExams = remember(exams, showOnlyUpcoming) {
        if (showOnlyUpcoming) {
            val upcoming = exams.filter { it.daysUntil >= 0 }
            upcoming.ifEmpty { exams }
        } else {
            exams
        }
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Surface(
            color = palette.surface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "לוח מבחנים — $classDisplayName",
                        color = palette.textPrimary,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "יום, שעה, מקצוע ופירוט מלא של כל מבחן (לחץ לפרטים)",
                        color = palette.textSecondary,
                        fontSize = 11.sp
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(false to "הכל (${exams.size})", true to "קרובים").forEach { (onlyUp, label) ->
                        val isSelected = showOnlyUpcoming == onlyUp
                        Surface(
                            color = if (isSelected) palette.accent else palette.card,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(
                                1.dp,
                                if (isSelected) palette.accent else palette.cardBorder
                            ),
                            modifier = Modifier.clickable { showOnlyUpcoming = onlyUp }
                        ) {
                            Text(
                                text = label,
                                color = if (isSelected) palette.accentOn else palette.textPrimary,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (displayedExams.isEmpty()) {
                item {
                    EmptySectionCard(
                        message = "לא נמצאו מבחנים בלוח המבחנים עבור $classDisplayName"
                    )
                }
            } else {
                items(
                    items = displayedExams,
                    key = { it.id }
                ) { exam ->
                    ExamCard(
                        exam = exam,
                        onClick = { onSelectExam(exam) }
                    )
                }
            }
        }
    }
}

@Composable
private fun EventsTab(
    events: List<CalendarEntry>,
    messages: List<String>,
    onSelectEvent: (CalendarEntry) -> Unit
) {
    val palette = LocalTechniPalette.current
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (messages.isNotEmpty()) {
            item {
                Text(
                    text = "הודעות כלליות",
                    color = palette.accent,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp
                )
            }
            items(messages) { msg ->
                Surface(
                    color = palette.card,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, palette.cardBorder),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = msg,
                        color = palette.textPrimary,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }
            item {
                Spacer(modifier = Modifier.height(4.dp))
            }
        }

        item {
            Text(
                text = "אירועים ומועדי בגרויות (${events.size})",
                color = palette.accent,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp
            )
        }

        if (events.isEmpty()) {
            item {
                EmptySectionCard(message = "אין אירועים קרובים רשומים במערכת")
            }
        } else {
            items(
                items = events,
                key = { it.id }
            ) { event ->
                EventCard(
                    event = event,
                    onClick = { onSelectEvent(event) }
                )
            }
        }
    }
}

@Composable
private fun EmptySectionCard(message: String) {
    val palette = LocalTechniPalette.current
    Surface(
        color = palette.card,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, palette.cardBorder),
        modifier = Modifier.fillMaxWidth()
    ) {
        Text(
            text = message,
            color = palette.textSecondary,
            fontSize = 13.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 22.dp)
        )
    }
}
