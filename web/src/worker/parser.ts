import {
  DEFAULT_BELL_SCHEDULE,
  type BellPeriod,
  type DayCell,
  type EventItem,
  type ExamItem,
  type MessageItem,
  type RawChange,
  type RawDaySchedule,
  type RawLesson,
  type ScheduleChangeItem,
  type SchoolClass,
} from '../shared/types';
import {
  doesClassListInclude,
  doesExamMatchClass,
  parseClassToken,
  type ClassMatchTarget,
  type ParsedClassRef,
} from '../shared/scheduleEngine';
import { ALL_CLASSES, normalizeClassLabel } from './classes';

const HEBREW_DAYS = [
  'יום ראשון',
  'יום שני',
  'יום שלישי',
  'יום רביעי',
  'יום חמישי',
  'יום שישי',
  'שבת',
];

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&amp;/gi, '&');
}

export function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ''))
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseUpdateDate(html: string): {
  lastUpdated: string;
  year: number;
  month: number;
} {
  const match = html.match(
    /מעודכן ל:\s*(\d{2}\.\d{2}\.\d{4}),\s*שעה:\s*(\d{2}:\d{2})/,
  );
  if (match) {
    const [, dateStr, timeStr] = match;
    const [, mm, yyyy] = dateStr.split('.');
    return {
      lastUpdated: `${dateStr}, שעה: ${timeStr}`,
      year: Number.parseInt(yyyy, 10),
      month: Number.parseInt(mm, 10),
    };
  }
  const now = new Date();
  return {
    lastUpdated: '',
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
  };
}

export function parseDateToIsoAndDay(dateStr: string): {
  isoDate: string;
  dayOfWeek: string;
} {
  const parts = dateStr.split('.');
  if (parts.length !== 3) {
    return { isoDate: dateStr, dayOfWeek: '' };
  }
  const dd = Number.parseInt(parts[0], 10);
  const mm = Number.parseInt(parts[1], 10);
  const yyyy = Number.parseInt(parts[2], 10);
  const isoDate = `${String(yyyy).padStart(4, '0')}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const dt = new Date(Date.UTC(yyyy, mm - 1, dd, 12, 0, 0));
  const dayOfWeek = HEBREW_DAYS[dt.getUTCDay()] ?? '';
  return { isoDate, dayOfWeek };
}

function inferYearForShortDate(
  dateShort: string,
  refYear: number,
  refMonth: number,
): { dateFull: string; isoDate: string } {
  const [ddStr, mmStr] = dateShort.split('.');
  const dd = Number.parseInt(ddStr ?? '1', 10);
  const mm = Number.parseInt(mmStr ?? '1', 10);
  let year = refYear;
  if (refMonth >= 11 && mm <= 2) {
    year += 1;
  } else if (refMonth <= 2 && mm >= 11) {
    year -= 1;
  }
  const dateFull = `${String(dd).padStart(2, '0')}.${String(mm).padStart(2, '0')}.${year}`;
  const isoDate = `${year}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  return { dateFull, isoDate };
}

export function lookupBellPeriod(
  bellSchedule: BellPeriod[],
  hour: number,
): BellPeriod {
  return (
    bellSchedule.find((p) => p.hour === hour) ??
    DEFAULT_BELL_SCHEDULE.find((p) => p.hour === hour) ?? {
      hour,
      startTime: '',
      endTime: '',
    }
  );
}

export function parseClassOptions(html: string): SchoolClass[] {
  const selectMatch = html.match(
    /<select[^>]*name=["']cls["'][^>]*>([\s\S]*?)<\/select>/i,
  );
  if (!selectMatch) return ALL_CLASSES;

  const classes: SchoolClass[] = [];
  const optRegex = /<option[^>]*value=["'](\d+)["'][^>]*>([\s\S]*?)<\/option>/gi;
  let m: RegExpExecArray | null;
  while ((m = optRegex.exec(selectMatch[1])) !== null) {
    const cls = Number.parseInt(m[1], 10);
    const rawLabel = stripTags(m[2]);
    const normalized = normalizeClassLabel(rawLabel);
    if (normalized) {
      classes.push({
        cls,
        grade: normalized.grade,
        classNumber: normalized.classNumber,
        rawLabel,
        displayName: normalized.displayName,
        isCollege: normalized.isCollege,
      });
    }
  }
  return classes.length > 0 ? classes : ALL_CLASSES;
}

function parseSubstituteRightSide(rightRaw: string): {
  substituteTeacher: string;
  room: string;
} {
  const cleaned = rightRaw.trim();
  // Match room starting with a digit (e.g. "06 מע' רובוטיקה", "56 יב 4", "40 יב-2")
  const digitRoomMatch = cleaned.match(/^([^\d]+?)\s+(\d+.*)$/);
  if (digitRoomMatch) {
    return {
      substituteTeacher: digitRoomMatch[1].trim(),
      room: digitRoomMatch[2].trim(),
    };
  }
  // Match known non-numeric school rooms (e.g. "מדסיה", "אולם ספורט", "ספריה")
  const namedRoomMatch = cleaned.match(
    /^(.+?)\s+((?:מדסיה|אולם|ספרייה|ספריה|מגרש|מע['׳]|חדר).*)$/,
  );
  if (namedRoomMatch) {
    return {
      substituteTeacher: namedRoomMatch[1].trim(),
      room: namedRoomMatch[2].trim(),
    };
  }
  return { substituteTeacher: cleaned, room: '' };
}

function parseRawLesson(innerHtml: string, dayIndex: number, hour: number): RawLesson | null {
  const boldMatch = innerHtml.match(/<b[^>]*>([\s\S]*?)<\/b>/i);
  const subject = boldMatch ? stripTags(boldMatch[1]) : '';
  const parts = innerHtml.split(/<br\s*\/?>/i);
  const topPart = parts[0] ?? '';
  const bottomPart = parts.slice(1).join(' ');

  const roomRaw = stripTags(topPart.replace(/<b[^>]*>[\s\S]*?<\/b>/i, ''));
  const room = roomRaw.replace(/^\((.+)\)$/, '$1').trim();
  const teacher = stripTags(bottomPart);

  if (!subject && !teacher) return null;
  return {
    subject: subject || teacher,
    teacher,
    room,
    hour,
    dayIndex,
  };
}

function parseRawChange(
  classAttr: string,
  innerHtml: string,
  dayIndex: number,
  hour: number,
): RawChange | null {
  const plainText = stripTags(innerHtml);
  if (!plainText) return null;

  if (classAttr.includes('TableFreeChange')) {
    const m = plainText.match(/^ביטול\s+(.+?),\s*(.+)$/);
    return {
      type: 'cancellation',
      rawText: plainText,
      hour,
      dayIndex,
      subject: m ? m[1].trim() : plainText.replace(/^ביטול\s*/, '').trim(),
      teacher: m ? m[2].trim() : '',
    };
  }

  if (classAttr.includes('TableFillChange')) {
    const arrowParts = plainText.split('<-');
    if (arrowParts.length >= 2) {
      const originalTeacher = arrowParts[0].trim();
      const { substituteTeacher, room } = parseSubstituteRightSide(
        arrowParts.slice(1).join('<-'),
      );
      return {
        type: 'substitution',
        rawText: plainText,
        hour,
        dayIndex,
        originalTeacher,
        substituteTeacher,
        teacher: originalTeacher,
        room,
      };
    }
    return {
      type: 'substitution',
      rawText: plainText,
      hour,
      dayIndex,
      originalTeacher: plainText,
      substituteTeacher: '',
    };
  }

  if (classAttr.includes('TableExamChange')) {
    const lines = innerHtml.split(/<br\s*\/?>/i).map((l) => stripTags(l));
    const line1 = lines[0] ?? plainText;
    const line2 = lines[1] ?? '';

    let title = line1;
    let room = '';
    const lastComma = line1.lastIndexOf(', ');
    if (lastComma > 0) {
      title = line1.slice(0, lastComma).trim();
      room = line1.slice(lastComma + 2).trim();
    }

    const teacherMatch = line2.match(/לקבוצה של\s*(.+)/);
    const teacher = teacherMatch ? teacherMatch[1].trim() : line2.trim();

    return {
      type: 'exam',
      rawText: plainText,
      hour,
      dayIndex,
      title,
      subject: extractExamSubject(title),
      teacher,
      room,
    };
  }

  if (classAttr.includes('TableRemoteChange')) {
    const linkMatch = innerHtml.match(/<a[^>]*href=["']([^"']+)["']/i);
    return {
      type: 'remote',
      rawText: plainText,
      hour,
      dayIndex,
      title: plainText,
      subject: plainText,
      remoteUrl: linkMatch ? decodeHtmlEntities(linkMatch[1]) : undefined,
    };
  }

  // Default: TableEventChange or other TTChange
  return {
    type: 'event',
    rawText: plainText,
    hour,
    dayIndex,
    title: plainText,
    subject: plainText,
  };
}

export interface ParsedGridResult {
  days: RawDaySchedule[];
  bellSchedule: BellPeriod[];
  lastUpdated: string;
}

export function parseScheduleTable(html: string): ParsedGridResult {
  const { lastUpdated, year: refYear, month: refMonth } = parseUpdateDate(html);
  const tableMatch = html.match(
    /<table[^>]*class=["'][^"']*TTTable[^"']*["'][^>]*>([\s\S]*?)<\/table>/i,
  );
  if (!tableMatch) {
    return { days: [], bellSchedule: DEFAULT_BELL_SCHEDULE, lastUpdated };
  }

  const rows: string[] = [];
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRegex.exec(tableMatch[1])) !== null) {
    rows.push(trMatch[1]);
  }
  if (rows.length === 0) {
    return { days: [], bellSchedule: DEFAULT_BELL_SCHEDULE, lastUpdated };
  }

  // Parse day headers from first row
  const days: RawDaySchedule[] = [];
  const headerRegex =
    /<td[^>]*class=["'][^"']*CTitle[^"']*["'][^>]*data-day=["'](\d+)["'][^>]*>([\s\S]*?)<\/td>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headerRegex.exec(rows[0])) !== null) {
    const dayIndex = Number.parseInt(hMatch[1], 10);
    const cellHtml = hMatch[2];
    const holidayMatch = cellHtml.match(
      /<span[^>]*class=["'][^"']*Holiday[^"']*["'][^>]*>([\s\S]*?)<\/span>/i,
    );
    const holiday = holidayMatch ? stripTags(holidayMatch[1]) : null;
    const withoutHoliday = cellHtml.replace(
      /<span[^>]*class=["'][^"']*Holiday[^"']*["'][^>]*>[\s\S]*?<\/span>/gi,
      '',
    );
    const headerText = stripTags(withoutHoliday);
    const dayParts = headerText.match(/^(יום\s+\S+)\s+(\d{2}\.\d{2})$/);
    const dayName = dayParts ? dayParts[1] : (HEBREW_DAYS[dayIndex] ?? headerText);
    const dateShort = dayParts ? dayParts[2] : '';
    const { dateFull, isoDate } = dateShort
      ? inferYearForShortDate(dateShort, refYear, refMonth)
      : { dateFull: '', isoDate: '' };

    days.push({
      dayIndex,
      dayName,
      dateShort,
      dateFull,
      isoDate,
      holiday,
      cells: [],
    });
  }

  const dayMap = new Map<number, RawDaySchedule>();
  for (const d of days) {
    dayMap.set(d.dayIndex, d);
  }

  const bellSchedule: BellPeriod[] = [];

  for (let r = 1; r < rows.length; r++) {
    const rowHtml = rows[r];
    const cnameMatch = rowHtml.match(
      /<td[^>]*class=["'][^"']*CName[^"']*["'][^>]*>([\s\S]*?)<\/td>/i,
    );
    if (!cnameMatch) continue;

    const hourNumMatch = cnameMatch[1].match(/<b[^>]*>\s*(\d+)/i);
    if (!hourNumMatch) continue;
    const hour = Number.parseInt(hourNumMatch[1], 10);

    const timeMatches = Array.from(
      cnameMatch[1].matchAll(
        /<span[^>]*class=["'][^"']*hour-time[^"']*["'][^>]*>(\d{2}:\d{2})<\/span>/gi,
      ),
    );
    const defaultPeriod = lookupBellPeriod(DEFAULT_BELL_SCHEDULE, hour);
    bellSchedule.push({
      hour,
      startTime: timeMatches[0]?.[1] ?? defaultPeriod.startTime,
      endTime: timeMatches[1]?.[1] ?? defaultPeriod.endTime,
    });

    const cellRegex =
      /<td[^>]*class=["'][^"']*TTCell[^"']*["'][^>]*data-day=["'](\d+)["'][^>]*>([\s\S]*?)<\/td>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(rowHtml)) !== null) {
      const dayIndex = Number.parseInt(cMatch[1], 10);
      const cellContent = cMatch[2];
      const dayObj = dayMap.get(dayIndex);
      if (!dayObj) continue;

      const lessons: RawLesson[] = [];
      const changes: RawChange[] = [];

      const divRegex = /<div[^>]*class=["']([^"']+)["'][^>]*>([\s\S]*?)<\/div>/gi;
      let dMatch: RegExpExecArray | null;
      while ((dMatch = divRegex.exec(cellContent)) !== null) {
        const clsAttr = dMatch[1];
        const inner = dMatch[2];
        if (clsAttr.includes('TTLesson')) {
          const lesson = parseRawLesson(inner, dayIndex, hour);
          if (lesson) lessons.push(lesson);
        } else if (clsAttr.includes('TTChange')) {
          const change = parseRawChange(clsAttr, inner, dayIndex, hour);
          if (change) changes.push(change);
        }
      }

      dayObj.cells.push({
        hour,
        lessons,
        changes,
        baselineLessons: [],
      });
    }
  }

  return {
    days,
    bellSchedule: bellSchedule.length > 0 ? bellSchedule : DEFAULT_BELL_SCHEDULE,
    lastUpdated,
  };
}

/**
 * Merges baseline weekly timetable lessons into a changestable week so every cell
 * knows its underlying baseline lessons (crucial for resolving original subject/room
 * when a cancellation, substitution, or exam replaces the lesson in-place).
 */
export function attachBaselineLessons(
  changesWeek: RawDaySchedule[],
  baselineWeek: RawDaySchedule[],
): RawDaySchedule[] {
  const baselineByDayHour = new Map<string, RawLesson[]>();
  for (const day of baselineWeek) {
    for (const cell of day.cells) {
      baselineByDayHour.set(`${day.dayIndex}:${cell.hour}`, cell.lessons);
    }
  }

  return changesWeek.map((day) => ({
    ...day,
    cells: day.cells.map((cell): DayCell => {
      const baseline = baselineByDayHour.get(`${day.dayIndex}:${cell.hour}`) ?? [];
      return {
        ...cell,
        baselineLessons: baseline,
      };
    }),
  }));
}

export function extractExamSubject(title: string): string {
  const cleaned = title
    .replace(/^(?:מבחן\s+מתכונת|מתכונת|מבחן|בוחן)\s+/i, '')
    .replace(/^ב(?=[\u0590-\u05ff])/, '')
    .trim();
  return cleaned || title.trim();
}

export function parseChangesList(
  html: string,
  bellSchedule: BellPeriod[],
  weeksForEnrichment: RawDaySchedule[] = [],
): ScheduleChangeItem[] {
  const items: ScheduleChangeItem[] = [];
  const liRegex =
    /<li[^>]*class=["'][^"']*ChangesInfo[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = liRegex.exec(html)) !== null) {
    const rawText = stripTags(m[1]);
    if (!rawText) continue;

    // 1. Cancellation: "18.11.2026, שיעור 2, כהן דנה, ביטול שעור"
    const cancelMatch = rawText.match(
      /^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*ביטול\s*שעו?ר$/,
    );
    if (cancelMatch) {
      const date = cancelMatch[1];
      const hour = Number.parseInt(cancelMatch[2], 10);
      const teacher = cancelMatch[3].trim();
      const period = lookupBellPeriod(bellSchedule, hour);
      const { isoDate, dayOfWeek } = parseDateToIsoAndDay(date);
      const enrichedSubject = resolveSubjectForChange(
        weeksForEnrichment,
        date,
        hour,
        teacher,
        'cancellation',
      );
      items.push({
        id: `chg-cancel-${isoDate}-${hour}-${idx++}`,
        date,
        isoDate,
        dayOfWeek,
        hour,
        startTime: period.startTime,
        endTime: period.endTime,
        type: 'cancellation',
        subject: enrichedSubject,
        teacher,
        substituteTeacher: null,
        room: null,
        rawText,
      });
      continue;
    }

    // 2. Substitution: "18.11.2026, שיעור 7, לוי יואב, מילוי מקום אברהם תומר, חדר: 06 מע' רובוטיקה"
    const subMatch = rawText.match(
      /^(\d{2}\.\d{2}\.\d{4}),\s*שיעור\s*(\d+),\s*([^,]+),\s*מילוי מקום\s*([^,]+?)(?:,\s*חדר:\s*(.+))?$/,
    );
    if (subMatch) {
      const date = subMatch[1];
      const hour = Number.parseInt(subMatch[2], 10);
      const teacher = subMatch[3].trim();
      const substituteTeacher = subMatch[4].trim();
      const room = subMatch[5]?.trim() || null;
      const period = lookupBellPeriod(bellSchedule, hour);
      const { isoDate, dayOfWeek } = parseDateToIsoAndDay(date);
      const enrichedSubject = resolveSubjectForChange(
        weeksForEnrichment,
        date,
        hour,
        teacher,
        'substitution',
      );
      items.push({
        id: `chg-sub-${isoDate}-${hour}-${idx++}`,
        date,
        isoDate,
        dayOfWeek,
        hour,
        startTime: period.startTime,
        endTime: period.endTime,
        type: 'substitution',
        subject: enrichedSubject,
        teacher,
        substituteTeacher,
        room,
        rawText,
      });
    }
  }

  return items;
}

function resolveSubjectForChange(
  weeks: RawDaySchedule[],
  dateFull: string,
  hour: number,
  teacher: string,
  type: 'cancellation' | 'substitution',
): string {
  const normTeacher = teacher.trim();
  for (const day of weeks) {
    if (day.dateFull !== dateFull) continue;
    const cell = day.cells.find((c) => c.hour === hour);
    if (!cell) continue;

    if (type === 'cancellation') {
      const matchingChange = cell.changes.find(
        (ch) =>
          ch.type === 'cancellation' &&
          ch.teacher?.trim() === normTeacher &&
          ch.subject,
      );
      if (matchingChange?.subject) return matchingChange.subject;
    }

    const matchingBaseline = cell.baselineLessons.find(
      (l) => l.teacher.trim() === normTeacher,
    );
    if (matchingBaseline?.subject) return matchingBaseline.subject;

    const matchingLesson = cell.lessons.find(
      (l) => l.teacher.trim() === normTeacher,
    );
    if (matchingLesson?.subject) return matchingLesson.subject;
  }

  // Fallback: search any day/hour baseline lessons taught by this teacher in the class
  for (const day of weeks) {
    for (const cell of day.cells) {
      const candidate =
        cell.baselineLessons.find((l) => l.teacher.trim() === normTeacher) ??
        cell.lessons.find((l) => l.teacher.trim() === normTeacher);
      if (candidate?.subject) return candidate.subject;
    }
  }
  return '';
}

export function parseSelectedClassFromHtml(html: string): ParsedClassRef | null {
  const selectMatch = html.match(
    /<select[^>]*name=["']cls["'][^>]*>([\s\S]*?)<\/select>/i,
  );
  if (!selectMatch) return null;

  const selectedOptMatch = selectMatch[1].match(
    /<option[^>]*selected(?:=["'][^"']*["'])?[^>]*>([\s\S]*?)<\/option>/i,
  );
  if (!selectedOptMatch) return null;

  return parseClassToken(stripTags(selectedOptMatch[1]));
}

export function parseExamsList(
  html: string,
  bellSchedule: BellPeriod[],
  targetClass?: ClassMatchTarget,
): ExamItem[] {
  const items: ExamItem[] = [];
  const effectiveTarget =
    targetClass !== undefined ? targetClass : parseSelectedClassFromHtml(html);

  const liRegex =
    /<li[^>]*class=["'][^"']*ChangesInfo[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = liRegex.exec(html)) !== null) {
    const inner = m[1];
    const rawText = stripTags(inner);
    if (!rawText) continue;

    const boldMatch = inner.match(/<b[^>]*>([\s\S]*?)<\/b>/i);
    const boldTitle = boldMatch ? stripTags(boldMatch[1]) : '';

    const parsed = rawText.match(
      /^(\d{2}\.\d{2}\.\d{4}),\s*(.+?)\s+(?:משיעור\s*(\d+)\s*עד\s*שיעור\s*(\d+)|שיעור\s*(\d+))\s+לכיתות:\s*(.+?)(?:\s+בקבוצה של\s*((?:(?!,\s*חדר:).)+?))?(?:,\s*חדר:\s*(.+))?$/,
    );
    if (!parsed) continue;

    const date = parsed[1];
    const title = boldTitle || parsed[2].trim();
    const startHour = Number.parseInt(parsed[3] ?? parsed[5], 10);
    const endHour = Number.parseInt(parsed[4] ?? parsed[5], 10);
    const classes = parsed[6].trim();
    const teacherGroup = parsed[7]?.trim() || null;
    const room = parsed[8]?.trim() || null;

    if (
      effectiveTarget &&
      !doesExamMatchClass({ classes, title, teacherGroup }, effectiveTarget)
    ) {
      continue;
    }

    const startPeriod = lookupBellPeriod(bellSchedule, startHour);
    const endPeriod = lookupBellPeriod(bellSchedule, endHour);
    const { isoDate, dayOfWeek } = parseDateToIsoAndDay(date);

    items.push({
      id: `exam-${isoDate}-${startHour}-${idx++}`,
      date,
      isoDate,
      dayOfWeek,
      title,
      subject: extractExamSubject(title),
      startHour,
      endHour,
      startTime: startPeriod.startTime,
      endTime: endPeriod.endTime,
      classes,
      teacherGroup,
      room,
      rawText,
    });
  }

  return items;
}

export function parseEventsList(
  html: string,
  bellSchedule: BellPeriod[],
  targetClass?: ClassMatchTarget,
): EventItem[] {
  const items: EventItem[] = [];
  const effectiveTarget =
    targetClass !== undefined ? targetClass : parseSelectedClassFromHtml(html);

  const liRegex =
    /<li[^>]*class=["'][^"']*ChangesInfo[^"']*["'][^>]*>([\s\S]*?)<\/li>/gi;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = liRegex.exec(html)) !== null) {
    const inner = m[1];
    const rawText = stripTags(inner);
    if (!rawText) continue;

    const boldMatch = inner.match(/<b[^>]*>([\s\S]*?)<\/b>/i);
    const boldTitle = boldMatch ? stripTags(boldMatch[1]) : '';

    const parsed = rawText.match(
      /^(\d{2}\.\d{2}\.\d{4}),\s*(.+?)\s+(?:משיעור\s*(\d+)\s*עד\s*שיעור\s*(\d+)|שיעור\s*(\d+))\s+לכיתות:\s*(.+?)(?:\s+בקבוצה של\s*((?:(?!,\s*חדר:).)+?))?(?:,\s*חדר:\s*(.+))?$/,
    );
    if (!parsed) continue;

    const date = parsed[1];
    const title = boldTitle || parsed[2].trim();
    const startHour = Number.parseInt(parsed[3] ?? parsed[5], 10);
    const endHour = Number.parseInt(parsed[4] ?? parsed[5], 10);
    const classes = parsed[6].trim();
    const room = parsed[8]?.trim() || null;

    if (effectiveTarget && !doesClassListInclude(classes, effectiveTarget)) {
      continue;
    }

    const startPeriod = lookupBellPeriod(bellSchedule, startHour);
    const endPeriod = lookupBellPeriod(bellSchedule, endHour);
    const { isoDate, dayOfWeek } = parseDateToIsoAndDay(date);

    items.push({
      id: `event-${isoDate}-${startHour}-${idx++}`,
      date,
      isoDate,
      dayOfWeek,
      title,
      startHour,
      endHour,
      startTime: startPeriod.startTime,
      endTime: endPeriod.endTime,
      classes,
      room,
      rawText,
    });
  }

  return items;
}

export function parseMessagesList(html: string): MessageItem[] {
  if (/EmptyList/.test(html) && /אין הודעות/.test(html)) {
    return [];
  }

  const items: MessageItem[] = [];
  const msgRegex =
    /<(?:div|td|li)[^>]*class=["'][^"']*(?:MsgCell|ChangesInfo)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|td|li)>/gi;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = msgRegex.exec(html)) !== null) {
    const body = stripTags(m[1]);
    if (!body || body === 'אין הודעות') continue;
    items.push({
      id: `msg-${idx++}`,
      body,
    });
  }
  return items;
}
