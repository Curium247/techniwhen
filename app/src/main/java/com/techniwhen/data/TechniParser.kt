package com.techniwhen.data

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlin.math.abs

object TechniParser {

    private val DATE_FORMATTER: DateTimeFormatter = DateTimeFormatter.ofPattern("dd.MM.yyyy")

    private val HEX_ENTITY_REGEX = Regex("&#x([0-9a-fA-F]+);")
    private val DEC_ENTITY_REGEX = Regex("&#([0-9]+);")
    private val TAG_STRIP_REGEX = Regex("<[^>]+>")
    private val MULTI_SPACE_REGEX = Regex("[ \\t\\u00A0]+")

    private val UPDATE_DATE_DIV_REGEX = Regex("""<div\s+class="UpdateDate"[^>]*>([\s\S]*?)</div>""", RegexOption.IGNORE_CASE)
    private val UPDATE_DATE_TEXT_REGEX = Regex("""מעודכן ל:\s*(\d{2}\.\d{2}\.\d{4}),\s*שעה:\s*(\d{2}:\d{2})""")

    private val SELECT_CLS_REGEX = Regex("""<select[^>]*name="cls"[^>]*>([\s\S]*?)</select>""", RegexOption.IGNORE_CASE)
    private val OPTION_CLS_REGEX = Regex("""<option\s+value="(\d+)"[^>]*>([\s\S]*?)</option>""", RegexOption.IGNORE_CASE)
    private val CLASS_LABEL_REGEX = Regex("""^(ט|י|יא|יב|יג|יד)'?\s*-\s*(\d+)$""")

    private val BELL_CELL_REGEX = Regex(
        """<td\s+class="CName"[^>]*>\s*<b>\s*(\d+)\s*<br\s*/?>\s*<span\s+class="hour-time"[^>]*>(\d{2}:\d{2})</span>\s*<br\s*/?>\s*<span\s+class="hour-time"[^>]*>(\d{2}:\d{2})</span>\s*</b>\s*</td>""",
        RegexOption.IGNORE_CASE
    )

    private val TT_TABLE_REGEX = Regex("""<table\s+class="TTTable"[^>]*>([\s\S]*?)</table>""", RegexOption.IGNORE_CASE)
    private val TR_REGEX = Regex("""<tr[^>]*>([\s\S]*?)</tr>""", RegexOption.IGNORE_CASE)
    private val CTITLE_REGEX = Regex("""<td\s+class="CTitle"\s+data-day="(\d+)"[^>]*>([\s\S]*?)</td>""", RegexOption.IGNORE_CASE)
    private val HOLIDAY_SPAN_REGEX = Regex("""<span\s+class="Holiday"[^>]*>([\s\S]*?)</span>""", RegexOption.IGNORE_CASE)
    private val DAY_HEADER_TEXT_REGEX = Regex("""(יום\s+\S+)\s+(\d{2}\.\d{2})""")

    private val HOUR_IN_ROW_REGEX = Regex("""<td\s+class="CName"[^>]*>\s*<b>\s*(\d+)""", RegexOption.IGNORE_CASE)
    private val TTCELL_REGEX = Regex("""<td\s+class="TTCell"\s+data-day="(\d+)"[^>]*>([\s\S]*?)</td>""", RegexOption.IGNORE_CASE)
    private val CELL_DIV_REGEX = Regex("""<div\s+class="([^"]+)"[^>]*>([\s\S]*?)</div>""", RegexOption.IGNORE_CASE)
    private val BOLD_REGEX = Regex("""<b>([\s\S]*?)</b>""", RegexOption.IGNORE_CASE)
    private val BR_SPLIT_REGEX = Regex("""<br\s*/?>""", RegexOption.IGNORE_CASE)

    private val CANCELLATION_GRID_REGEX = Regex("""^ביטול\s+(.+?),\s*(.+)$""")
    private val SUBSTITUTION_GRID_REGEX = Regex("""^(.+?)\s*<-\s*(.+)$""")
    private val SUB_TEACHER_ROOM_SPLIT_REGEX = Regex("""^([^\d]+?)(?:\s+(\d+.*|מדסיה.*))?$""")

    private val CHANGES_LI_REGEX = Regex("""<li\s+class="ChangesInfo"[^>]*>([\s\S]*?)</li>""", RegexOption.IGNORE_CASE)
    private val FLAT_CANCEL_REGEX = Regex("""^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*ביטול\s+שעור$""")
    private val FLAT_SUB_REGEX = Regex("""^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*מילוי\s+מקום\s*([^,]+?)(?:,\s*חדר:\s*(.+))?$""")

    private val EXAM_EVENT_LI_REGEX = Regex(
        """^(\d{2}\.\d{2}\.\d{4}),\s*(.+?)\s+(?:משיעור\s*(\d+)\s*עד\s*שיעור\s*(\d+)|שיעור\s*(\d+))\s+לכיתות:\s*(.+?)(?:\s+בקבוצה של\s*([^,]+?))?(?:,\s*חדר:\s*(.+))?$"""
    )

    private val MSG_CELL_REGEX = Regex("""<td\s+class="MsgCell"[^>]*>([\s\S]*?)</td>""", RegexOption.IGNORE_CASE)

    private data class BaselineLesson(
        val subject: String,
        val teacher: String,
        val room: String
    )

    fun unescapeHtml(raw: String): String {
        if (raw.isEmpty()) return ""
        var result = HEX_ENTITY_REGEX.replace(raw) { match ->
            val code = match.groupValues[1].toIntOrNull(16)
            if (code != null) code.toChar().toString() else match.value
        }
        result = DEC_ENTITY_REGEX.replace(result) { match ->
            val code = match.groupValues[1].toIntOrNull(10)
            if (code != null) code.toChar().toString() else match.value
        }
        result = result
            .replace("&nbsp;", " ")
            .replace("&quot;", "\"")
            .replace("&apos;", "'")
            .replace("&#39;", "'")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&laquo;", "«")
            .replace("&raquo;", "»")
            .replace("&amp;", "&")
        return MULTI_SPACE_REGEX.replace(result, " ").trim()
    }

    fun stripTagsAndUnescape(rawHtml: String): String {
        return unescapeHtml(TAG_STRIP_REGEX.replace(rawHtml, " "))
    }

    fun parseServerUpdateTimestamp(html: String): String {
        val divMatch = UPDATE_DATE_DIV_REGEX.find(html) ?: return ""
        val inner = stripTagsAndUnescape(divMatch.groupValues[1])
        val match = UPDATE_DATE_TEXT_REGEX.find(inner)
        return if (match != null) {
            "${match.groupValues[1]}, שעה: ${match.groupValues[2]}"
        } else {
            inner.removePrefix("מעודכן ל:").trim()
        }
    }

    fun resolveReferenceDate(serverUpdateTimestamp: String): LocalDate {
        val datePart = serverUpdateTimestamp.substringBefore(",").trim()
        val parsedServerDate = try {
            if (datePart.matches(Regex("""\d{2}\.\d{2}\.\d{4}"""))) {
                LocalDate.parse(datePart, DATE_FORMATTER)
            } else {
                null
            }
        } catch (_: Throwable) {
            null
        }
        val systemToday = LocalDate.now()
        return if (parsedServerDate != null && abs(ChronoUnit.DAYS.between(systemToday, parsedServerDate)) > 14) {
            parsedServerDate
        } else {
            systemToday
        }
    }

    fun parseClasses(html: String): List<SchoolClass> {
        val selectBody = SELECT_CLS_REGEX.find(html)?.groupValues?.get(1)
            ?: return TechniDefaults.ALL_SCHOOL_CLASSES
        val parsed = mutableListOf<SchoolClass>()
        for (match in OPTION_CLS_REGEX.findAll(selectBody)) {
            val clsId = match.groupValues[1].toIntOrNull() ?: continue
            val rawLabel = unescapeHtml(match.groupValues[2])
            val labelMatch = CLASS_LABEL_REGEX.find(rawLabel)
            if (labelMatch != null) {
                val grade = labelMatch.groupValues[1]
                val classNum = labelMatch.groupValues[2].toIntOrNull() ?: 1
                val isHighSchool = grade in setOf("ט", "י", "יא", "יב")
                parsed.add(
                    SchoolClass(
                        clsId = clsId,
                        grade = grade,
                        classNum = classNum,
                        displayName = "$grade' - $classNum",
                        isHighSchool = isHighSchool
                    )
                )
            } else {
                val fallback = TechniDefaults.findClass(clsId)
                parsed.add(fallback.copy(displayName = rawLabel.ifBlank { fallback.displayName }))
            }
        }
        return parsed.ifEmpty { TechniDefaults.ALL_SCHOOL_CLASSES }
    }

    fun parseBellSchedule(html: String): Map<Int, BellPeriod> {
        val map = TechniDefaults.DEFAULT_BELL_MAP.toMutableMap()
        for (match in BELL_CELL_REGEX.findAll(html)) {
            val hour = match.groupValues[1].toIntOrNull() ?: continue
            val start = match.groupValues[2]
            val end = match.groupValues[3]
            map[hour] = BellPeriod(hour = hour, startTime = start, endTime = end)
        }
        return map
    }

    private fun parseBaselineLessonsMap(timetableHtml: String?): Map<Pair<Int, Int>, List<BaselineLesson>> {
        if (timetableHtml.isNullOrBlank()) return emptyMap()
        val tableBody = TT_TABLE_REGEX.find(timetableHtml)?.groupValues?.get(1) ?: return emptyMap()
        val result = mutableMapOf<Pair<Int, Int>, List<BaselineLesson>>()

        for (trMatch in TR_REGEX.findAll(tableBody)) {
            val rowHtml = trMatch.groupValues[1]
            val hour = HOUR_IN_ROW_REGEX.find(rowHtml)?.groupValues?.get(1)?.toIntOrNull() ?: continue
            for (cellMatch in TTCELL_REGEX.findAll(rowHtml)) {
                val dayIndex = cellMatch.groupValues[1].toIntOrNull() ?: continue
                val cellHtml = cellMatch.groupValues[2]
                val lessons = mutableListOf<BaselineLesson>()
                for (divMatch in CELL_DIV_REGEX.findAll(cellHtml)) {
                    val cssClass = divMatch.groupValues[1]
                    if (!cssClass.contains("TTLesson")) continue
                    val parsed = parseLessonDiv(divMatch.groupValues[2])
                    lessons.add(parsed)
                }
                if (lessons.isNotEmpty()) {
                    result[dayIndex to hour] = lessons
                }
            }
        }
        return result
    }

    private fun parseLessonDiv(innerHtml: String): BaselineLesson {
        val boldMatch = BOLD_REGEX.find(innerHtml)
        val subject = if (boldMatch != null) {
            stripTagsAndUnescape(boldMatch.groupValues[1])
        } else {
            ""
        }
        val afterBold = if (boldMatch != null) {
            innerHtml.substring(boldMatch.range.last + 1)
        } else {
            innerHtml
        }
        val parts = BR_SPLIT_REGEX.split(afterBold, limit = 2)
        val rawRoom = if (parts.isNotEmpty()) stripTagsAndUnescape(parts[0]) else ""
        val room = rawRoom.trim().removeSurrounding("(", ")").trim()
        val teacher = if (parts.size > 1) stripTagsAndUnescape(parts[1]) else ""
        return BaselineLesson(subject = subject, teacher = teacher, room = room)
    }

    private fun resolveFullDate(dateShort: String, referenceDate: LocalDate): String {
        val parts = dateShort.split(".")
        if (parts.size != 2) return dateShort
        val day = parts[0].toIntOrNull() ?: return dateShort
        val month = parts[1].toIntOrNull() ?: return dateShort
        var year = referenceDate.year
        if (referenceDate.monthValue >= 10 && month <= 3) {
            year += 1
        } else if (referenceDate.monthValue <= 3 && month >= 10) {
            year -= 1
        }
        return "%02d.%02d.%04d".format(day, month, year)
    }

    fun hebrewDayName(date: LocalDate): String {
        return when (date.dayOfWeek) {
            DayOfWeek.SUNDAY -> "יום ראשון"
            DayOfWeek.MONDAY -> "יום שני"
            DayOfWeek.TUESDAY -> "יום שלישי"
            DayOfWeek.WEDNESDAY -> "יום רביעי"
            DayOfWeek.THURSDAY -> "יום חמישי"
            DayOfWeek.FRIDAY -> "יום שישי"
            DayOfWeek.SATURDAY -> "יום שבת"
        }
    }

    fun dayIndexFromDate(date: LocalDate): Int {
        return when (date.dayOfWeek) {
            DayOfWeek.SUNDAY -> 0
            DayOfWeek.MONDAY -> 1
            DayOfWeek.TUESDAY -> 2
            DayOfWeek.WEDNESDAY -> 3
            DayOfWeek.THURSDAY -> 4
            DayOfWeek.FRIDAY -> 5
            DayOfWeek.SATURDAY -> 6
        }
    }

    fun extractExamSubject(examTitle: String): String {
        var cleaned = examTitle.trim()
        cleaned = cleaned.replace(Regex("""^מבחן\s+מתכונת\s+ב?"""), "")
        cleaned = cleaned.replace(Regex("""^מבחן\s+ב?"""), "")
        cleaned = cleaned.replace(Regex("""\s+שכבת?\s+(?:ט|י|יא|יב|י"א|י"ב)'?.*$"""), "")
        cleaned = cleaned.replace(Regex("""\s+(?:ט|י|יא|יב)'?\s*\d+.*$"""), "")
        cleaned = cleaned.replace(Regex("""\s+כולל תוספת זמן.*$"""), "")
        return cleaned.trim().ifBlank { examTitle.trim() }
    }

    fun parseWeekTable(
        changestableHtml: String,
        baselineTimetableHtml: String?,
        referenceDate: LocalDate,
        bellMap: Map<Int, BellPeriod>
    ): List<DayColumn> {
        val tableBody = TT_TABLE_REGEX.find(changestableHtml)?.groupValues?.get(1) ?: return emptyList()
        val rows = TR_REGEX.findAll(tableBody).map { it.groupValues[1] }.toList()
        if (rows.isEmpty()) return emptyList()

        val baselineMap = parseBaselineLessonsMap(baselineTimetableHtml)

        val dayColumnsMap = linkedMapOf<Int, DayColumn>()
        val entriesByDay = mutableMapOf<Int, MutableList<CalendarEntry>>()

        // Parse header row (first <tr> containing td.CTitle)
        for (ctitleMatch in CTITLE_REGEX.findAll(rows.first())) {
            val dayIndex = ctitleMatch.groupValues[1].toIntOrNull() ?: continue
            val headerInnerHtml = ctitleMatch.groupValues[2]
            val holidayMatch = HOLIDAY_SPAN_REGEX.find(headerInnerHtml)
            val holidayName = if (holidayMatch != null) {
                stripTagsAndUnescape(holidayMatch.groupValues[1])
            } else {
                ""
            }
            val withoutHolidayHtml = if (holidayMatch != null) {
                headerInnerHtml.removeRange(holidayMatch.range)
            } else {
                headerInnerHtml
            }
            val headerText = stripTagsAndUnescape(withoutHolidayHtml)
            val dayHeaderMatch = DAY_HEADER_TEXT_REGEX.find(headerText)
            val dayName = dayHeaderMatch?.groupValues?.get(1) ?: headerText
            val dateShort = dayHeaderMatch?.groupValues?.get(2) ?: ""
            val fullDate = if (dateShort.isNotBlank()) resolveFullDate(dateShort, referenceDate) else ""

            dayColumnsMap[dayIndex] = DayColumn(
                dayIndex = dayIndex,
                dayName = dayName,
                dateShort = dateShort,
                fullDate = fullDate,
                holidayName = holidayName,
                entries = emptyList()
            )
            entriesByDay[dayIndex] = mutableListOf()
        }

        // Parse hour rows
        for (rowHtml in rows.drop(1)) {
            val hour = HOUR_IN_ROW_REGEX.find(rowHtml)?.groupValues?.get(1)?.toIntOrNull() ?: continue
            val period = bellMap[hour] ?: BellPeriod(hour, "", "")

            for (cellMatch in TTCELL_REGEX.findAll(rowHtml)) {
                val dayIndex = cellMatch.groupValues[1].toIntOrNull() ?: continue
                val dayCol = dayColumnsMap[dayIndex] ?: continue
                val cellHtml = cellMatch.groupValues[2]

                val rawDivs = CELL_DIV_REGEX.findAll(cellHtml).map {
                    it.groupValues[1].trim() to it.groupValues[2]
                }.toList()

                if (rawDivs.isEmpty()) continue

                val inCellRegularLessons = rawDivs
                    .filter { it.first.contains("TTLesson") }
                    .map { parseLessonDiv(it.second) }

                val slotBaselines = (baselineMap[dayIndex to hour].orEmpty() + inCellRegularLessons)
                    .distinctBy { "${it.subject}|${it.teacher}|${it.room}" }

                val dayEntries = entriesByDay.getOrPut(dayIndex) { mutableListOf() }

                rawDivs.forEachIndexed { idx, (cssClass, innerHtml) ->
                    when {
                        cssClass.contains("TableFreeChange") -> {
                            val rawText = stripTagsAndUnescape(innerHtml)
                            val cancelMatch = CANCELLATION_GRID_REGEX.find(rawText)
                            val subject = cancelMatch?.groupValues?.get(1)?.trim()
                                ?: slotBaselines.firstOrNull()?.subject
                                ?: rawText.removePrefix("ביטול").trim()
                            val teacher = cancelMatch?.groupValues?.get(2)?.trim()
                                ?: slotBaselines.firstOrNull()?.teacher
                                ?: ""
                            val matchedBaseline = slotBaselines.firstOrNull {
                                (teacher.isNotBlank() && it.teacher == teacher) ||
                                    (subject.isNotBlank() && it.subject == subject)
                            } ?: slotBaselines.firstOrNull()

                            val baselineRoom = matchedBaseline?.room ?: ""
                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_cancel_${idx}_${subject.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = subject,
                                    title = "ביטול $subject",
                                    teacher = teacher,
                                    originalTeacher = teacher,
                                    substituteTeacher = "",
                                    room = baselineRoom,
                                    changeType = ChangeType.CANCELLATION,
                                    baselineSubject = matchedBaseline?.subject ?: subject,
                                    baselineTeacher = matchedBaseline?.teacher ?: teacher,
                                    baselineRoom = baselineRoom,
                                    rawText = rawText
                                )
                            )
                        }

                        cssClass.contains("TableFillChange") -> {
                            val rawText = stripTagsAndUnescape(innerHtml)
                            val subMatch = SUBSTITUTION_GRID_REGEX.find(rawText)
                            val originalTeacher = subMatch?.groupValues?.get(1)?.trim() ?: ""
                            val rhs = subMatch?.groupValues?.get(2)?.trim() ?: rawText
                            val rhsMatch = SUB_TEACHER_ROOM_SPLIT_REGEX.find(rhs)
                            val substituteTeacher = rhsMatch?.groupValues?.get(1)?.trim() ?: rhs
                            val newRoom = rhsMatch?.groupValues?.get(2)?.trim() ?: ""

                            val matchedBaseline = slotBaselines.firstOrNull {
                                originalTeacher.isNotBlank() && it.teacher == originalTeacher
                            } ?: slotBaselines.firstOrNull {
                                substituteTeacher.isNotBlank() && it.teacher == substituteTeacher
                            } ?: slotBaselines.firstOrNull()

                            val subject = matchedBaseline?.subject?.takeIf { it.isNotBlank() } ?: "מילוי מקום"
                            val baselineRoom = matchedBaseline?.room ?: ""
                            val effectiveRoom = newRoom.ifBlank { baselineRoom }

                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_sub_${idx}_${originalTeacher.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = subject,
                                    title = "$subject (החלפת מורה)",
                                    teacher = substituteTeacher,
                                    originalTeacher = originalTeacher,
                                    substituteTeacher = substituteTeacher,
                                    room = effectiveRoom,
                                    changeType = ChangeType.SUBSTITUTION,
                                    baselineSubject = matchedBaseline?.subject ?: "",
                                    baselineTeacher = originalTeacher,
                                    baselineRoom = baselineRoom,
                                    rawText = rawText
                                )
                            )
                        }

                        cssClass.contains("TableExamChange") -> {
                            val parts = BR_SPLIT_REGEX.split(innerHtml, limit = 2)
                            val line1 = if (parts.isNotEmpty()) stripTagsAndUnescape(parts[0]) else ""
                            val line2 = if (parts.size > 1) stripTagsAndUnescape(parts[1]) else ""
                            val examTitle = if (line1.contains(",")) {
                                line1.substringBeforeLast(",").trim()
                            } else {
                                line1.trim()
                            }
                            val room = if (line1.contains(",")) {
                                line1.substringAfterLast(",").trim()
                            } else {
                                ""
                            }
                            val teacherGroup = line2.removePrefix("לקבוצה של").trim()
                            val subject = extractExamSubject(examTitle)
                            val matchedBaseline = slotBaselines.firstOrNull()

                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_exam_${idx}_${examTitle.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = subject,
                                    title = examTitle,
                                    teacher = teacherGroup,
                                    room = room,
                                    changeType = ChangeType.EXAM,
                                    baselineSubject = matchedBaseline?.subject ?: "",
                                    baselineTeacher = matchedBaseline?.teacher ?: "",
                                    baselineRoom = matchedBaseline?.room ?: "",
                                    rawText = stripTagsAndUnescape(innerHtml)
                                )
                            )
                        }

                        cssClass.contains("TableEventChange") -> {
                            val eventTitle = stripTagsAndUnescape(innerHtml)
                            val matchedBaseline = slotBaselines.firstOrNull()
                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_event_${idx}_${eventTitle.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = "אירוע",
                                    title = eventTitle,
                                    teacher = "",
                                    room = "",
                                    changeType = ChangeType.EVENT,
                                    baselineSubject = matchedBaseline?.subject ?: "",
                                    baselineTeacher = matchedBaseline?.teacher ?: "",
                                    baselineRoom = matchedBaseline?.room ?: "",
                                    rawText = eventTitle
                                )
                            )
                        }

                        cssClass.contains("TableRemoteChange") -> {
                            val remoteText = stripTagsAndUnescape(innerHtml)
                            val matchedBaseline = slotBaselines.firstOrNull()
                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_remote_${idx}_${remoteText.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = matchedBaseline?.subject?.ifBlank { remoteText } ?: remoteText,
                                    title = remoteText,
                                    teacher = matchedBaseline?.teacher ?: "",
                                    room = "שיעור מרחוק",
                                    changeType = ChangeType.REMOTE,
                                    baselineSubject = matchedBaseline?.subject ?: "",
                                    baselineTeacher = matchedBaseline?.teacher ?: "",
                                    baselineRoom = matchedBaseline?.room ?: "",
                                    rawText = remoteText
                                )
                            )
                        }

                        cssClass.contains("TTLesson") -> {
                            val lesson = parseLessonDiv(innerHtml)
                            dayEntries.add(
                                CalendarEntry(
                                    id = "grid_${dayCol.fullDate}_${hour}_lesson_${idx}_${lesson.subject.hashCode()}_${lesson.teacher.hashCode()}",
                                    dayIndex = dayIndex,
                                    dayName = dayCol.dayName,
                                    dateString = dayCol.fullDate,
                                    hour = hour,
                                    startHour = hour,
                                    endHour = hour,
                                    startTime = period.startTime,
                                    endTime = period.endTime,
                                    subject = lesson.subject,
                                    title = lesson.subject,
                                    teacher = lesson.teacher,
                                    room = lesson.room,
                                    changeType = ChangeType.NONE,
                                    baselineSubject = lesson.subject,
                                    baselineTeacher = lesson.teacher,
                                    baselineRoom = lesson.room,
                                    rawText = "${lesson.subject} ${lesson.room} ${lesson.teacher}".trim()
                                )
                            )
                        }
                    }
                }
            }
        }

        return dayColumnsMap.map { (dayIndex, col) ->
            col.copy(entries = entriesByDay[dayIndex].orEmpty())
        }
    }

    fun parseFlatChanges(
        changesHtml: String?,
        currentWeekDays: List<DayColumn>,
        nextWeekDays: List<DayColumn>,
        bellMap: Map<Int, BellPeriod>
    ): List<ScheduleChangeItem> {
        val mergedMap = linkedMapOf<String, ScheduleChangeItem>()

        // 1. Collect rich CANCELLATION and SUBSTITUTION entries from currentWeekDays & nextWeekDays
        for (day in (currentWeekDays + nextWeekDays)) {
            for (entry in day.entries) {
                if (entry.changeType != ChangeType.CANCELLATION && entry.changeType != ChangeType.SUBSTITUTION) {
                    continue
                }
                val origTeacher = entry.originalTeacher.ifBlank { entry.teacher }
                val key = "${day.fullDate}|${entry.hour}|${entry.changeType}|$origTeacher"
                val desc = when (entry.changeType) {
                    ChangeType.CANCELLATION -> "ביטול ${entry.subject}" +
                        if (origTeacher.isNotBlank()) " ($origTeacher)" else ""
                    ChangeType.SUBSTITUTION -> buildString {
                        append("מילוי מקום: ${entry.substituteTeacher} במקום $origTeacher")
                        if (entry.room.isNotBlank()) append(" • חדר: ${entry.room}")
                    }
                    else -> entry.rawText
                }
                mergedMap[key] = ScheduleChangeItem(
                    id = "chg_${day.fullDate}_${entry.hour}_${entry.changeType}_${origTeacher.hashCode()}",
                    dateString = day.fullDate,
                    dayName = day.dayName,
                    hour = entry.hour,
                    startTime = entry.startTime,
                    endTime = entry.endTime,
                    changeType = entry.changeType,
                    subject = entry.subject,
                    originalTeacher = origTeacher,
                    substituteTeacher = entry.substituteTeacher,
                    room = entry.room,
                    description = desc
                )
            }
        }

        // 2. Parse tab=changes <li class="ChangesInfo"> and merge/enrich
        if (!changesHtml.isNullOrBlank()) {
            for (liMatch in CHANGES_LI_REGEX.findAll(changesHtml)) {
                val text = stripTagsAndUnescape(liMatch.groupValues[1])
                val cancelMatch = FLAT_CANCEL_REGEX.find(text)
                if (cancelMatch != null) {
                    val dateStr = cancelMatch.groupValues[1]
                    val hour = cancelMatch.groupValues[2].toIntOrNull() ?: 0
                    val teacher = cancelMatch.groupValues[3].trim()
                    val period = bellMap[hour] ?: BellPeriod(hour, "", "")
                    val dayName = parseLocalDateOrNull(dateStr)?.let { hebrewDayName(it) } ?: ""
                    val key = "$dateStr|$hour|${ChangeType.CANCELLATION}|$teacher"
                    val existing = mergedMap[key]
                    val subject = existing?.subject?.takeIf { it.isNotBlank() } ?: "שיעור"
                    mergedMap[key] = ScheduleChangeItem(
                        id = "chg_${dateStr}_${hour}_CANCELLATION_${teacher.hashCode()}",
                        dateString = dateStr,
                        dayName = existing?.dayName?.ifBlank { dayName } ?: dayName,
                        hour = hour,
                        startTime = period.startTime,
                        endTime = period.endTime,
                        changeType = ChangeType.CANCELLATION,
                        subject = subject,
                        originalTeacher = teacher,
                        substituteTeacher = "",
                        room = existing?.room ?: "",
                        description = if (subject != "שיעור") "ביטול $subject ($teacher)" else text
                    )
                    continue
                }

                val subMatch = FLAT_SUB_REGEX.find(text)
                if (subMatch != null) {
                    val dateStr = subMatch.groupValues[1]
                    val hour = subMatch.groupValues[2].toIntOrNull() ?: 0
                    val origTeacher = subMatch.groupValues[3].trim()
                    val subTeacher = subMatch.groupValues[4].trim()
                    val room = subMatch.groupValues[5].trim()
                    val period = bellMap[hour] ?: BellPeriod(hour, "", "")
                    val dayName = parseLocalDateOrNull(dateStr)?.let { hebrewDayName(it) } ?: ""
                    val key = "$dateStr|$hour|${ChangeType.SUBSTITUTION}|$origTeacher"
                    val existing = mergedMap[key]
                    val subject = existing?.subject?.takeIf { it.isNotBlank() } ?: "מילוי מקום"
                    val effectiveRoom = room.ifBlank { existing?.room ?: "" }
                    mergedMap[key] = ScheduleChangeItem(
                        id = "chg_${dateStr}_${hour}_SUBSTITUTION_${origTeacher.hashCode()}",
                        dateString = dateStr,
                        dayName = existing?.dayName?.ifBlank { dayName } ?: dayName,
                        hour = hour,
                        startTime = period.startTime,
                        endTime = period.endTime,
                        changeType = ChangeType.SUBSTITUTION,
                        subject = subject,
                        originalTeacher = origTeacher,
                        substituteTeacher = subTeacher,
                        room = effectiveRoom,
                        description = buildString {
                            if (subject != "מילוי מקום") append("$subject • ")
                            append("מילוי מקום: $subTeacher במקום $origTeacher")
                            if (effectiveRoom.isNotBlank()) append(" • חדר: $effectiveRoom")
                        }
                    )
                }
            }
        }

        return mergedMap.values.sortedWith(
            compareBy<ScheduleChangeItem> {
                parseLocalDateOrNull(it.dateString)?.toEpochDay() ?: Long.MAX_VALUE
            }.thenBy { it.hour }
        )
    }

    fun parseExams(
        examsHtml: String?,
        bellMap: Map<Int, BellPeriod>,
        referenceDate: LocalDate
    ): List<ExamItem> {
        if (examsHtml.isNullOrBlank()) return emptyList()
        val exams = mutableListOf<ExamItem>()

        for (liMatch in CHANGES_LI_REGEX.findAll(examsHtml)) {
            val innerHtml = liMatch.groupValues[1]
            val boldTitle = BOLD_REGEX.find(innerHtml)?.let { stripTagsAndUnescape(it.groupValues[1]) } ?: ""
            val plainText = stripTagsAndUnescape(innerHtml)
            val match = EXAM_EVENT_LI_REGEX.find(plainText) ?: continue

            val dateStr = match.groupValues[1]
            val examTitle = boldTitle.ifBlank { match.groupValues[2].trim() }
            val startHour = match.groupValues[3].toIntOrNull()
                ?: match.groupValues[5].toIntOrNull()
                ?: 1
            val endHour = match.groupValues[4].toIntOrNull()
                ?: match.groupValues[5].toIntOrNull()
                ?: startHour
            val targetClasses = match.groupValues[6].trim()
            val teacherGroup = match.groupValues[7].trim()
            val room = match.groupValues[8].trim()

            val startTime = bellMap[startHour]?.startTime ?: ""
            val endTime = bellMap[endHour]?.endTime ?: ""
            val examDate = parseLocalDateOrNull(dateStr)
            val dayName = examDate?.let { hebrewDayName(it) } ?: ""
            val daysUntil = examDate?.let { ChronoUnit.DAYS.between(referenceDate, it).toInt() } ?: 0
            val subject = extractExamSubject(examTitle)

            exams.add(
                ExamItem(
                    id = "exam_${dateStr}_${startHour}_${endHour}_${examTitle.hashCode()}_${teacherGroup.hashCode()}",
                    dateString = dateStr,
                    dayName = dayName,
                    subject = subject,
                    examTitle = examTitle,
                    startHour = startHour,
                    endHour = endHour,
                    startTime = startTime,
                    endTime = endTime,
                    targetClasses = targetClasses,
                    teacherGroup = teacherGroup,
                    room = room,
                    daysUntil = daysUntil,
                    rawText = plainText
                )
            )
        }

        return exams.sortedWith(
            compareBy<ExamItem> {
                parseLocalDateOrNull(it.dateString)?.toEpochDay() ?: Long.MAX_VALUE
            }.thenBy { it.startHour }
        )
    }

    fun parseEvents(
        eventsHtml: String?,
        bellMap: Map<Int, BellPeriod>,
        referenceDate: LocalDate
    ): List<CalendarEntry> {
        if (eventsHtml.isNullOrBlank()) return emptyList()
        val events = mutableListOf<CalendarEntry>()

        for (liMatch in CHANGES_LI_REGEX.findAll(eventsHtml)) {
            val innerHtml = liMatch.groupValues[1]
            val boldTitle = BOLD_REGEX.find(innerHtml)?.let { stripTagsAndUnescape(it.groupValues[1]) } ?: ""
            val plainText = stripTagsAndUnescape(innerHtml)
            val match = EXAM_EVENT_LI_REGEX.find(plainText) ?: continue

            val dateStr = match.groupValues[1]
            val eventTitle = boldTitle.ifBlank { match.groupValues[2].trim() }
            val startHour = match.groupValues[3].toIntOrNull()
                ?: match.groupValues[5].toIntOrNull()
                ?: 1
            val endHour = match.groupValues[4].toIntOrNull()
                ?: match.groupValues[5].toIntOrNull()
                ?: startHour
            val targetClasses = match.groupValues[6].trim()
            val teacherGroup = match.groupValues[7].trim()
            val room = match.groupValues[8].trim()

            val startTime = bellMap[startHour]?.startTime ?: ""
            val endTime = bellMap[endHour]?.endTime ?: ""
            val eventDate = parseLocalDateOrNull(dateStr)
            val dayName = eventDate?.let { hebrewDayName(it) } ?: ""
            val dayIdx = eventDate?.let { dayIndexFromDate(it) } ?: 0
            val daysUntil = eventDate?.let { ChronoUnit.DAYS.between(referenceDate, it).toInt() }
            val subject = if (eventTitle.contains("בגרות")) "בגרות" else "אירוע בית ספרי"

            events.add(
                CalendarEntry(
                    id = "evt_${dateStr}_${startHour}_${endHour}_${eventTitle.hashCode()}",
                    dayIndex = dayIdx,
                    dayName = dayName,
                    dateString = dateStr,
                    hour = startHour,
                    startHour = startHour,
                    endHour = endHour,
                    startTime = startTime,
                    endTime = endTime,
                    subject = subject,
                    title = eventTitle,
                    teacher = teacherGroup,
                    room = room,
                    changeType = ChangeType.EVENT,
                    targetClasses = targetClasses,
                    rawText = plainText,
                    daysUntil = daysUntil
                )
            )
        }

        return events.sortedWith(
            compareBy<CalendarEntry> {
                parseLocalDateOrNull(it.dateString)?.toEpochDay() ?: Long.MAX_VALUE
            }.thenBy { it.startHour }
        )
    }

    fun parseMessages(messagesHtml: String?): List<String> {
        if (messagesHtml.isNullOrBlank()) return emptyList()
        if (messagesHtml.contains("EmptyList")) return emptyList()
        val list = mutableListOf<String>()
        for (match in MSG_CELL_REGEX.findAll(messagesHtml)) {
            val text = stripTagsAndUnescape(match.groupValues[1])
            if (text.isNotBlank() && text != "אין הודעות") {
                list.add(text)
            }
        }
        return list
    }

    fun buildBundle(
        clsId: Int,
        changestableHtml: String,
        changestableWeek1Html: String? = null,
        timetableHtml: String? = null,
        changesHtml: String? = null,
        examsHtml: String? = null,
        eventsHtml: String? = null,
        messagesHtml: String? = null,
        lastSyncedEpochMillis: Long = System.currentTimeMillis()
    ): ClassScheduleBundle {
        val classes = parseClasses(changestableHtml)
        val classDisplayName = classes.firstOrNull { it.clsId == clsId }?.displayName
            ?: TechniDefaults.findClass(clsId).displayName

        val serverUpdateTimestamp = parseServerUpdateTimestamp(changestableHtml)
            .ifBlank { "18.11.2026, שעה: 15:14" }
        val referenceDate = resolveReferenceDate(serverUpdateTimestamp)
        val bellMap = parseBellSchedule(changestableHtml)

        val currentWeekDays = parseWeekTable(
            changestableHtml = changestableHtml,
            baselineTimetableHtml = timetableHtml,
            referenceDate = referenceDate,
            bellMap = bellMap
        )

        val nextWeekDays = if (!changestableWeek1Html.isNullOrBlank()) {
            parseWeekTable(
                changestableHtml = changestableWeek1Html,
                baselineTimetableHtml = timetableHtml,
                referenceDate = referenceDate,
                bellMap = bellMap
            )
        } else {
            emptyList()
        }

        val flatChanges = parseFlatChanges(
            changesHtml = changesHtml,
            currentWeekDays = currentWeekDays,
            nextWeekDays = nextWeekDays,
            bellMap = bellMap
        )

        val exams = parseExams(
            examsHtml = examsHtml,
            bellMap = bellMap,
            referenceDate = referenceDate
        )

        val events = parseEvents(
            eventsHtml = eventsHtml,
            bellMap = bellMap,
            referenceDate = referenceDate
        )

        val generalMessages = parseMessages(messagesHtml)

        return ClassScheduleBundle(
            clsId = clsId,
            classDisplayName = classDisplayName,
            serverUpdateTimestamp = serverUpdateTimestamp,
            lastSyncedEpochMillis = lastSyncedEpochMillis,
            currentWeekDays = currentWeekDays,
            nextWeekDays = nextWeekDays,
            flatChanges = flatChanges,
            exams = exams,
            events = events,
            generalMessages = generalMessages
        )
    }

    private fun parseLocalDateOrNull(dateStr: String): LocalDate? {
        return try {
            LocalDate.parse(dateStr.trim(), DATE_FORMATTER)
        } catch (_: Throwable) {
            null
        }
    }
}
