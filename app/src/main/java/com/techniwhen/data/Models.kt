package com.techniwhen.data

enum class AppThemeOption(val id: String, val displayNameHe: String, val isDark: Boolean) {
    BLACK("black", "שחור (OLED Black)", true),
    WHITE("white", "לבן (White Light)", false),
    CATPPUCCIN_LATTE("latte", "Catppuccin Latte", false),
    CATPPUCCIN_FRAPPE("frappe", "Catppuccin Frappé", true),
    CATPPUCCIN_MACCHIATO("macchiato", "Catppuccin Macchiato", true),
    CATPPUCCIN_MOCHA("mocha", "Catppuccin Mocha", true);

    companion object {
        fun fromId(id: String?): AppThemeOption {
            return entries.firstOrNull { it.id == id } ?: CATPPUCCIN_MOCHA
        }
    }
}

enum class ChangeType { NONE, CANCELLATION, SUBSTITUTION, EXAM, EVENT, REMOTE }

data class SchoolClass(
    val clsId: Int,
    val grade: String,
    val classNum: Int,
    val displayName: String,
    val isHighSchool: Boolean = true
)

data class BellPeriod(val hour: Int, val startTime: String, val endTime: String)

data class CalendarEntry(
    val id: String,
    val dayIndex: Int,
    val dayName: String,
    val dateString: String,
    val hour: Int,
    val startHour: Int,
    val endHour: Int,
    val startTime: String,
    val endTime: String,
    val subject: String,
    val title: String,
    val teacher: String,
    val originalTeacher: String = "",
    val substituteTeacher: String = "",
    val room: String = "",
    val changeType: ChangeType = ChangeType.NONE,
    val baselineSubject: String = "",
    val baselineTeacher: String = "",
    val baselineRoom: String = "",
    val targetClasses: String = "",
    val rawText: String = "",
    val daysUntil: Int? = null
)

data class DayColumn(
    val dayIndex: Int,
    val dayName: String,
    val dateShort: String,
    val fullDate: String,
    val holidayName: String = "",
    val entries: List<CalendarEntry> = emptyList()
)

data class ExamItem(
    val id: String,
    val dateString: String,
    val dayName: String,
    val subject: String,
    val examTitle: String,
    val startHour: Int,
    val endHour: Int,
    val startTime: String,
    val endTime: String,
    val targetClasses: String,
    val teacherGroup: String = "",
    val room: String = "",
    val daysUntil: Int = 0,
    val rawText: String = ""
)

data class ScheduleChangeItem(
    val id: String,
    val dateString: String,
    val dayName: String,
    val hour: Int,
    val startTime: String,
    val endTime: String,
    val changeType: ChangeType,
    val subject: String,
    val originalTeacher: String,
    val substituteTeacher: String = "",
    val room: String = "",
    val description: String = ""
)

data class ClassScheduleBundle(
    val clsId: Int,
    val classDisplayName: String,
    val serverUpdateTimestamp: String,
    val lastSyncedEpochMillis: Long,
    val currentWeekDays: List<DayColumn>,
    val nextWeekDays: List<DayColumn>,
    val flatChanges: List<ScheduleChangeItem>,
    val exams: List<ExamItem>,
    val events: List<CalendarEntry>,
    val generalMessages: List<String> = emptyList()
)

data class UserSettings(
    val selectedClsId: Int = 24,
    val theme: AppThemeOption = AppThemeOption.CATPPUCCIN_MOCHA,
    val autoSyncFiveMinutes: Boolean = true,
    val notifyChanges: Boolean = true,
    val notifyExamsWeek: Boolean = true,
    val showZeroHour: Boolean = true,
    val showCollegeClasses: Boolean = false
)

data class SyncState(
    val isSyncing: Boolean = false,
    val isOffline: Boolean = false,
    val lastError: String? = null,
    val lastSyncTimeFormatted: String = ""
)

object TechniDefaults {
    val DEFAULT_BELL_SCHEDULE: List<BellPeriod> = listOf(
        BellPeriod(0, "07:25", "08:10"),
        BellPeriod(1, "08:10", "08:55"),
        BellPeriod(2, "08:55", "09:40"),
        BellPeriod(3, "09:55", "10:40"),
        BellPeriod(4, "10:40", "11:25"),
        BellPeriod(5, "11:30", "12:15"),
        BellPeriod(6, "12:15", "13:00"),
        BellPeriod(7, "13:40", "14:25"),
        BellPeriod(8, "14:25", "15:10"),
        BellPeriod(9, "15:15", "16:00"),
        BellPeriod(10, "16:00", "16:45")
    )

    val DEFAULT_BELL_MAP: Map<Int, BellPeriod> = DEFAULT_BELL_SCHEDULE.associateBy { it.hour }

    val HIGH_SCHOOL_CLASSES: List<SchoolClass> = listOf(
        // Grade 9 (שכבה ט')
        SchoolClass(1, "ט", 1, "ט' - 1", isHighSchool = true),
        SchoolClass(2, "ט", 2, "ט' - 2", isHighSchool = true),
        SchoolClass(3, "ט", 3, "ט' - 3", isHighSchool = true),
        SchoolClass(4, "ט", 4, "ט' - 4", isHighSchool = true),
        SchoolClass(37, "ט", 5, "ט' - 5", isHighSchool = true),
        // Grade 10 (שכבה י')
        SchoolClass(8, "י", 1, "י' - 1", isHighSchool = true),
        SchoolClass(9, "י", 2, "י' - 2", isHighSchool = true),
        SchoolClass(10, "י", 3, "י' - 3", isHighSchool = true),
        SchoolClass(11, "י", 4, "י' - 4", isHighSchool = true),
        SchoolClass(12, "י", 5, "י' - 5", isHighSchool = true),
        SchoolClass(39, "י", 6, "י' - 6", isHighSchool = true),
        // Grade 11 (שכבה יא')
        SchoolClass(16, "יא", 1, "יא' - 1", isHighSchool = true),
        SchoolClass(17, "יא", 2, "יא' - 2", isHighSchool = true),
        SchoolClass(18, "יא", 3, "יא' - 3", isHighSchool = true),
        SchoolClass(19, "יא", 4, "יא' - 4", isHighSchool = true),
        SchoolClass(20, "יא", 5, "יא' - 5", isHighSchool = true),
        SchoolClass(44, "יא", 6, "יא' - 6", isHighSchool = true),
        // Grade 12 (שכבה יב')
        SchoolClass(23, "יב", 1, "יב' - 1", isHighSchool = true),
        SchoolClass(24, "יב", 2, "יב' - 2", isHighSchool = true),
        SchoolClass(25, "יב", 3, "יב' - 3", isHighSchool = true),
        SchoolClass(26, "יב", 4, "יב' - 4", isHighSchool = true),
        SchoolClass(27, "יב", 5, "יב' - 5", isHighSchool = true),
        SchoolClass(45, "יב", 6, "יב' - 6", isHighSchool = true)
    )

    val COLLEGE_CLASSES: List<SchoolClass> = listOf(
        SchoolClass(29, "יג", 1, "יג' - 1", isHighSchool = false),
        SchoolClass(30, "יג", 2, "יג' - 2", isHighSchool = false),
        SchoolClass(31, "יג", 3, "יג' - 3", isHighSchool = false),
        SchoolClass(32, "יג", 4, "יג' - 4", isHighSchool = false),
        SchoolClass(34, "יד", 1, "יד' - 1", isHighSchool = false),
        SchoolClass(35, "יד", 2, "יד' - 2", isHighSchool = false),
        SchoolClass(36, "יד", 3, "יד' - 3", isHighSchool = false)
    )

    val ALL_SCHOOL_CLASSES: List<SchoolClass> = HIGH_SCHOOL_CLASSES + COLLEGE_CLASSES

    fun findClass(clsId: Int): SchoolClass {
        return ALL_SCHOOL_CLASSES.firstOrNull { it.clsId == clsId }
            ?: SchoolClass(clsId, "יב", 2, "כיתה $clsId", isHighSchool = true)
    }
}
