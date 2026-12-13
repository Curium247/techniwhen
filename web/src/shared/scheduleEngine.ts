import {
  DEFAULT_BELL_SCHEDULE,
  type BellPeriod,
  type ChangeType,
  type DayCell,
  type DaySchedule,
  type DetectedSubjectOption,
  type DetectedSubjectsSummary,
  type EventItem,
  type ExamItem,
  type GradeGroup,
  type LiveLessonState,
  type OriginalLessonRef,
  type RawChange,
  type RawDaySchedule,
  type RawLesson,
  type ScheduleBlock,
  type ScheduleBundle,
  type ScheduleChangeItem,
  type SchoolClass,
  type SubjectFilterConfig,
  type SyncWindowInfo,
  type UserSettings,
} from './types';

export interface ParsedClassRef {
  grade: GradeGroup;
  classNumber: number;
}

export type ClassMatchTarget =
  | ParsedClassRef
  | Pick<SchoolClass, 'grade' | 'classNumber'>
  | string
  | null
  | undefined;

const ORDERED_GRADES: GradeGroup[] = ['ט', 'י', 'יא', 'יב', 'יג', 'יד'];
const GRADE_ORDER_INDEX: Record<GradeGroup, number> = {
  ט: 0,
  י: 1,
  יא: 2,
  יב: 3,
  יג: 4,
  יד: 5,
};
const MAX_CLASSES_PER_GRADE: Record<GradeGroup, number> = {
  ט: 6,
  י: 6,
  יא: 6,
  יב: 6,
  יג: 4,
  יד: 3,
};

export function normalizeClassKey(ref: ParsedClassRef): string {
  return `${ref.grade}-${ref.classNumber}`;
}

/**
 * Parses any Hebrew class representation ("יב'- 2", "יב' - 2", "יב-2", "יב 2", "יב2", "י-6")
 * into a canonical { grade, classNumber } pair.
 */
export function parseClassToken(raw: string): ParsedClassRef | null {
  const cleaned = raw
    .replace(/\u00a0/g, ' ')
    .replace(/['״׳"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const match = cleaned.match(/^(יב|יא|יג|יד|ט|י)\s*[-–—]?\s*(\d+)$/);
  if (!match) return null;
  const grade = match[1] as GradeGroup;
  const classNumber = Number.parseInt(match[2], 10);
  if (!Number.isFinite(classNumber) || classNumber <= 0) return null;
  return { grade, classNumber };
}

function resolveClassTarget(target: ClassMatchTarget): ParsedClassRef | null {
  if (!target) return null;
  if (typeof target === 'string') return parseClassToken(target);
  if (target.grade && Number.isFinite(target.classNumber) && target.classNumber > 0) {
    return { grade: target.grade, classNumber: target.classNumber };
  }
  return null;
}

export function expandClassRange(
  start: ParsedClassRef,
  end: ParsedClassRef,
): ParsedClassRef[] {
  const si = GRADE_ORDER_INDEX[start.grade];
  const ei = GRADE_ORDER_INDEX[end.grade];
  if (si === undefined || ei === undefined) return [];

  const out: ParsedClassRef[] = [];
  if (si === ei) {
    const lo = Math.min(start.classNumber, end.classNumber);
    const hi = Math.max(start.classNumber, end.classNumber);
    for (let n = lo; n <= hi; n++) {
      out.push({ grade: start.grade, classNumber: n });
    }
    return out;
  }

  const [gLo, nLo, gHi, nHi] =
    si < ei
      ? [si, start.classNumber, ei, end.classNumber]
      : [ei, end.classNumber, si, start.classNumber];

  for (let g = gLo; g <= gHi; g++) {
    const grade = ORDERED_GRADES[g];
    const from = g === gLo ? nLo : 1;
    const to =
      g === gHi
        ? nHi
        : Math.max(MAX_CLASSES_PER_GRADE[grade] ?? 6, g === gLo ? nLo : 6);
    for (let n = from; n <= to; n++) {
      out.push({ grade, classNumber: n });
    }
  }
  return out;
}

/**
 * Parses a Shahaf "לכיתות:" string (single class, comma lists, and `...` ranges such as
 * "יב'- 1...יב'- 5", "י-6, י'-2...י'-5", "יב'- 2...יב'- 4, יב'- 6") into canonical keys ("יב-2").
 */
export function parseClassesList(classesStr: string): Set<string> {
  const result = new Set<string>();
  if (!classesStr || !classesStr.trim()) return result;

  const segments = classesStr
    .replace(/\u00a0/g, ' ')
    .split(/[,;+]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const seg of segments) {
    if (/\.{2,}|…/.test(seg)) {
      const rangeParts = seg.split(/\.{2,}|…/).map((s) => s.trim());
      if (rangeParts.length >= 2) {
        const start = parseClassToken(rangeParts[0]);
        const end = parseClassToken(rangeParts[rangeParts.length - 1]);
        if (start && end) {
          for (const item of expandClassRange(start, end)) {
            result.add(normalizeClassKey(item));
          }
          continue;
        }
        if (start) result.add(normalizeClassKey(start));
        if (end) result.add(normalizeClassKey(end));
        continue;
      }
    }
    const token = parseClassToken(seg);
    if (token) {
      result.add(normalizeClassKey(token));
    }
  }

  return result;
}

/**
 * Returns true if the target class is included in a Shahaf "לכיתות:" string.
 * If classesStr has no parseable class tokens (empty), returns true unless strictNonEmpty is true.
 */
export function doesClassListInclude(
  classesStr: string,
  target: ClassMatchTarget,
  strictNonEmpty = false,
): boolean {
  const targetRef = resolveClassTarget(target);
  if (!targetRef) return true;
  const parsed = parseClassesList(classesStr);
  if (parsed.size === 0) {
    return !strictNonEmpty;
  }
  return parsed.has(normalizeClassKey(targetRef));
}

/**
 * Extracts explicit class tokens mentioned inside an exam title (e.g. "יב1+יב2", "יא 1 + יא2", "י'1"),
 * ignoring grade-only references ("שכבה יב") and unit-level numbers ("5 יח\"ל").
 */
export function extractExplicitTitleClasses(title: string): Set<string> {
  const out = new Set<string>();
  if (!title) return out;
  const re =
    /(?:^|[^\u0590-\u05ff\d])(י["״׳']?[אבגד]|ט|י)['״׳"]?\s*[-–—]?\s*([1-6])(?=$|[^\u0590-\u05ff\d])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(title)) !== null) {
    const after = title.slice(m.index + m[0].length);
    if (/^\s*יח/.test(after)) continue;
    const grade = m[1].replace(/["״׳']/g, '');
    out.add(`${grade}-${m[2]}`);
  }
  return out;
}

/**
 * Extracts explicit grade-level targets mentioned in an exam title (e.g. "שכבה יב", "שכבת י\"א",
 * "שכבת יא+יב", or standalone two-letter grade like "לשון עולים י\"ב").
 */
export function extractTitleGrades(title: string): Set<GradeGroup> {
  const out = new Set<GradeGroup>();
  if (!title) return out;

  const shichvaMatch = title.match(
    /שכב(?:ה|ת)\s+((?:י["״׳']?[אבגד]|ט|י)['״׳"]?(?:\s*[+,/]\s*(?:י["״׳']?[אבגד]|ט|י)['״׳"]?)*)/,
  );
  if (shichvaMatch) {
    const tokens = shichvaMatch[1]
      .split(/[+,/]/)
      .map((s) => s.replace(/['״׳"\s]/g, ''));
    for (const t of tokens) {
      if (ORDERED_GRADES.includes(t as GradeGroup)) {
        out.add(t as GradeGroup);
      }
    }
  }

  // Also detect standalone two-letter grades (יא, יב, יג, יד) not followed by a class digit.
  // Require punctuation (י"ד / יד') for יד when not preceded by שכבה/שכבת, since bare "יד" is a common Hebrew word ("יד ושם", "יד לבנים").
  const standaloneRe =
    /(?:^|[^\u0590-\u05ff])(י["״׳']?[אבגד])(['״׳"]?)(?=$|[^\u0590-\u05ff\d])/g;
  let sm: RegExpExecArray | null;
  while ((sm = standaloneRe.exec(title)) !== null) {
    const rawToken = sm[1] + sm[2];
    const normalized = sm[1].replace(/["״׳']/g, '') as GradeGroup;
    if (normalized === 'יד' && !/["״׳']/.test(rawToken)) {
      continue;
    }
    if (ORDERED_GRADES.includes(normalized)) {
      out.add(normalized);
    }
  }

  return out;
}

/**
 * Strictly validates whether an exam belongs to the user's selected class by checking:
 * 1. `exam.classes` ("לכיתות:") with full range/comma/punctuation normalization
 * 2. Explicit class targets in `exam.title` (e.g. "יב1+יב2", "י'1")
 * 3. Explicit grade targets in `exam.title` (e.g. "שכבה י'", "שכבת י\"א")
 * 4. For multi-class or unlabelled exams, verifying `teacherGroup` actually teaches this class
 */
export function doesExamMatchClass(
  exam: Pick<ExamItem, 'classes' | 'title' | 'teacherGroup'>,
  targetClass: ClassMatchTarget,
  teacherMap?: Map<string, string[]> | null,
): boolean {
  const targetRef = resolveClassTarget(targetClass);
  if (!targetRef) return true;
  const targetKey = normalizeClassKey(targetRef);

  const parsedClasses = parseClassesList(exam.classes ?? '');
  if (parsedClasses.size > 0 && !parsedClasses.has(targetKey)) {
    return false;
  }

  const titleClasses = extractExplicitTitleClasses(exam.title ?? '');
  if (titleClasses.size > 0 && !titleClasses.has(targetKey)) {
    return false;
  }

  const titleGrades = extractTitleGrades(exam.title ?? '');
  if (titleGrades.size > 0 && !titleGrades.has(targetRef.grade)) {
    return false;
  }

  // For multi-class range exams (or exams with empty classes), ensure teacherGroup actually teaches this class
  if (
    teacherMap &&
    teacherMap.size > 0 &&
    exam.teacherGroup &&
    (parsedClasses.size > 1 || parsedClasses.size === 0)
  ) {
    const tKey = normalizeTeacherName(exam.teacherGroup);
    if (tKey && getTeacherSubjects(teacherMap, tKey).length === 0) {
      return false;
    }
  }

  return true;
}

export interface ParsedSubjectMeta {
  raw: string;
  baseSubject: string;
  unitLevel: string | null;
  isLashonOlim: boolean;
  isPhysics5: boolean;
  normalizedKey: string;
}

const CHANGE_BADGE_HE: Record<ChangeType, string | null> = {
  none: null,
  cancellation: 'בוטל',
  substitution: 'החלפת מורה',
  exam: 'מבחן',
  event: 'אירוע',
  remote: 'למידה מרחוק',
};

// Matches "לשון עולים", "מבחן בלשון עולים י\"ב", "מבחן בלשון שכבה י' עולים", "עברית לעולים"
const LASHON_OLIM_RE =
  /לשון[\s\S]*עולים|עולים[\s\S]*לשון|עברית\s*לעולים|(?:^|[\s"״'׳\-–—(])עולים(?:$|[\s"״'׳\-–—),.!])/i;
const PHYSICS_RE = /פי[זס]יקה/i;
const PHYSICS_1_BAGRUT_RE = /פי[זס]יקה\s*[-–—]?\s*בגרות\s*1\s*יח/i;
const UNIT_LEVEL_RE =
  /(?:^|[\s\-–—(])([1-5])\s*(?:יח["״׳']?ל|יחל|יח['׳]|יחידות)(?:$|[\s\-–—),.!])/;

function normalizeWhitespace(s: string): string {
  return s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

export function normalizeTeacherName(t: string): string {
  return normalizeWhitespace(t).replace(/["״'׳]/g, '');
}

/**
 * Matches two Hebrew teacher names reliably, including reversed First/Last token order
 * (e.g. "כהן דנה" vs "דנה כהן") and quote/whitespace differences.
 */
export function teachersMatch(a: string, b: string): boolean {
  const na = normalizeTeacherName(a);
  const nb = normalizeTeacherName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(' ').filter(Boolean);
  const tb = nb.split(' ').filter(Boolean);
  if (ta.length >= 2 && ta.length === tb.length) {
    const sa = [...ta].sort().join(' ');
    const sb = [...tb].sort().join(' ');
    if (sa === sb) return true;
  }
  return false;
}

function hasTeacherInSet(set: Set<string>, teacher: string): boolean {
  const key = normalizeTeacherName(teacher);
  if (!key) return false;
  if (set.has(key)) return true;
  for (const entry of set) {
    if (teachersMatch(entry, key)) return true;
  }
  return false;
}

function getTeacherSubjects(
  teacherMap: Map<string, string[]>,
  teacher: string,
): string[] {
  const key = normalizeTeacherName(teacher);
  if (!key) return [];
  const direct = teacherMap.get(key);
  if (direct && direct.length > 0) return direct;
  for (const [k, subjects] of teacherMap.entries()) {
    if (teachersMatch(k, key) && subjects.length > 0) {
      return subjects;
    }
  }
  return [];
}

/**
 * Canonicalizes Hebrew spelling variations between timetables and exams
 * (e.g. פיסיקה -> פיזיקה, הסטוריה -> היסטוריה, תנך -> תנ"ך).
 */
export function normalizeSubjectSpelling(s: string): string {
  return normalizeWhitespace(s)
    .replace(/פיסיקה/g, 'פיזיקה')
    .replace(/הסטוריה/g, 'היסטוריה')
    .replace(/(^|[\s\-])תנך($|[\s\-])/g, '$1תנ"ך$2');
}

/**
 * Unifies spelling variations (e.g. פיסיקה -> פיזיקה) and extracts יח"ל unit level,
 * לשון עולים flag, and פיזיקה 5 יח"ל flag from any lesson, change, or exam title.
 */
export function parseSubjectMeta(rawSubject: string): ParsedSubjectMeta {
  const cleaned = normalizeWhitespace(rawSubject);
  const isLashonOlim = LASHON_OLIM_RE.test(cleaned);
  const isPhysics1Bagrut = PHYSICS_1_BAGRUT_RE.test(cleaned);

  const unitMatch = cleaned.match(UNIT_LEVEL_RE);
  const unitLevel = isPhysics1Bagrut ? null : (unitMatch ? unitMatch[1] : null);

  let base = cleaned;
  if (isPhysics1Bagrut) {
    base = 'פיזיקה - בגרות 1 יח"ל';
  } else if (unitMatch) {
    base = cleaned
      .replace(
        /[\s\-–—(]*[1-5]\s*(?:יח["״׳']?ל|יחל|יח['׳]|יחידות)[\s\-–—)]*/g,
        ' ',
      )
      .replace(/[\-–—]+$/g, '')
      .trim();
  }

  base = normalizeSubjectSpelling(base).replace(/[\-–—]+$/g, '').trim();

  const isPhysics5 =
    !isPhysics1Bagrut &&
    PHYSICS_RE.test(cleaned) &&
    (unitLevel === '5' || /פי[זס]יקה[\s\-–—]*5\b/.test(cleaned));

  if (isLashonOlim) {
    base = 'לשון עולים';
  } else if (isPhysics5 && !base) {
    base = 'פיזיקה';
  }

  const finalBase = base || cleaned;
  return {
    raw: cleaned,
    baseSubject: finalBase,
    unitLevel: unitLevel ?? (isPhysics5 ? '5' : null),
    isLashonOlim,
    isPhysics5,
    normalizedKey: finalBase.toLowerCase(),
  };
}

function getCanonicalSubjectMetaKey(subject: string): string {
  const meta = parseSubjectMeta(subject);
  return [
    meta.normalizedKey,
    `u:${meta.unitLevel ?? ''}`,
    `o:${meta.isLashonOlim ? 1 : 0}`,
    `p5:${meta.isPhysics5 ? 1 : 0}`,
  ].join('|');
}

function getRawLessonHomeroomGroupKey(lesson: RawLesson): string {
  return getCanonicalSubjectMetaKey(lesson.subject);
}

/**
 * Within a single cell, when multiple lessons share the exact same canonical subject & unit level
 * (e.g. מתמטיקה-3 יח"ל across 4 homerooms: 54 - יב5, 56 יב 4, 55 יב-3, 40 יב-2) AND at least one
 * lesson has a room matching targetClass (e.g. 40 יב-2), drops sibling lessons whose rooms belong
 * to other classes while keeping targetClass's own lesson(s) and preserving distinct unit levels.
 */
function filterRawLessonHomeroomSiblings(
  lessons: RawLesson[],
  targetClass: ParsedClassRef | null,
): { kept: RawLesson[]; dropped: RawLesson[] } {
  if (!targetClass || lessons.length <= 1) {
    return { kept: lessons, dropped: [] };
  }
  const targetKey = normalizeClassKey(targetClass);
  const ownMatchGroups = new Set<string>();
  for (const lesson of lessons) {
    const rc = extractRoomClass(lesson.room);
    if (rc && normalizeClassKey(rc.classRef) === targetKey) {
      ownMatchGroups.add(getRawLessonHomeroomGroupKey(lesson));
    }
  }
  if (ownMatchGroups.size === 0) {
    return { kept: lessons, dropped: [] };
  }

  const kept: RawLesson[] = [];
  const dropped: RawLesson[] = [];
  for (const lesson of lessons) {
    const key = getRawLessonHomeroomGroupKey(lesson);
    if (ownMatchGroups.has(key)) {
      const rc = extractRoomClass(lesson.room);
      if (rc && normalizeClassKey(rc.classRef) !== targetKey) {
        dropped.push(lesson);
        continue;
      }
    }
    kept.push(lesson);
  }
  return { kept, dropped };
}

function collectHomeroomTeacherSets(
  weeks: RawDaySchedule[],
  targetClass: ParsedClassRef | null,
): {
  keptTeachers: Set<string>;
  otherClassOnlyTeachers: Set<string>;
} {
  const keptTeachers = new Set<string>();
  const droppedTeachers = new Set<string>();
  if (!targetClass) {
    return { keptTeachers, otherClassOnlyTeachers: new Set() };
  }

  for (const day of weeks) {
    for (const cell of day.cells) {
      // Evaluate homeroom ownership across baseline + active lessons together so that if
      // targetClass's own homeroom teacher was cancelled out of cell.lessons, other classes'
      // homeroom teachers remaining in cell.lessons are STILL recognized as dropped siblings.
      const combined = [...cell.baselineLessons, ...cell.lessons];
      const { kept, dropped } = filterRawLessonHomeroomSiblings(combined, targetClass);
      for (const l of kept) {
        const key = normalizeTeacherName(l.teacher);
        if (key) keptTeachers.add(key);
      }
      for (const l of dropped) {
        const key = normalizeTeacherName(l.teacher);
        if (key) droppedTeachers.add(key);
      }
    }
  }

  const otherClassOnlyTeachers = new Set<string>();
  for (const t of droppedTeachers) {
    if (!keptTeachers.has(t)) {
      otherClassOnlyTeachers.add(t);
    }
  }
  return { keptTeachers, otherClassOnlyTeachers };
}

/**
 * Builds a per-class teacher -> Set<rawSubject> map from all timetable and changestable lessons.
 * Essential because techni.shahaf.site exam titles omit יח"ל and TableFillChange omits subject names.
 * When targetClass is known, excludes homeroom-sibling lessons belonging to other classes.
 */
export function buildTeacherSubjectMap(
  weeks: RawDaySchedule[],
  targetClass?: ClassMatchTarget,
): Map<string, string[]> {
  const targetRef = resolveClassTarget(targetClass);
  const { otherClassOnlyTeachers } = collectHomeroomTeacherSets(weeks, targetRef);
  const map = new Map<string, Set<string>>();
  const add = (teacher: string, subject: string) => {
    const key = normalizeTeacherName(teacher);
    const subj = normalizeWhitespace(subject);
    if (!key || !subj) return;
    let set = map.get(key);
    if (!set) {
      set = new Set<string>();
      map.set(key, set);
    }
    set.add(subj);
  };

  for (const day of weeks) {
    for (const cell of day.cells) {
      const keptBaseline = filterRawLessonHomeroomSiblings(
        cell.baselineLessons,
        targetRef,
      ).kept;
      const keptLessons = filterRawLessonHomeroomSiblings(
        cell.lessons,
        targetRef,
      ).kept;
      for (const l of keptBaseline) add(l.teacher, l.subject);
      for (const l of keptLessons) add(l.teacher, l.subject);
      for (const ch of cell.changes) {
        if (ch.type === 'cancellation' && ch.teacher && ch.subject) {
          if (otherClassOnlyTeachers.has(normalizeTeacherName(ch.teacher))) {
            continue;
          }
          add(ch.teacher, ch.subject);
        }
      }
    }
  }

  const out = new Map<string, string[]>();
  for (const [k, set] of map.entries()) {
    out.set(k, Array.from(set));
  }
  return out;
}

/**
 * Returns true if the only physics track in this class is פיסיקה-5 יח"ל (grades יא'/יב'),
 * so "מבחן בפיזיקה שכבה יב" unambiguously belongs to פיזיקה 5 יח"ל even without a teacher match.
 */
export function isPhysics5OnlyClass(weeks: RawDaySchedule[]): boolean {
  let hasPhysics5 = false;
  let hasOtherPhysics = false;
  for (const day of weeks) {
    for (const cell of day.cells) {
      const all = [...cell.baselineLessons, ...cell.lessons];
      for (const l of all) {
        if (!PHYSICS_RE.test(l.subject)) continue;
        if (parseSubjectMeta(l.subject).isPhysics5) {
          hasPhysics5 = true;
        } else {
          hasOtherPhysics = true;
        }
      }
    }
  }
  return hasPhysics5 && !hasOtherPhysics;
}

/**
 * Infers the exact timetable subject (including יח"ל) for an exam or in-grid exam change
 * using its title, teacherGroup, and the class's teacher->subjects map.
 */
export function inferExamSubject(
  examTitle: string,
  teacherGroup: string | null | undefined,
  teacherMap: Map<string, string[]>,
  physics5Only: boolean,
): string | null {
  const normTitle = normalizeSubjectSpelling(examTitle);
  if (LASHON_OLIM_RE.test(normTitle)) {
    return 'לשון עולים';
  }

  const teacherKey = teacherGroup ? normalizeTeacherName(teacherGroup) : '';
  const teacherSubjects = teacherKey
    ? getTeacherSubjects(teacherMap, teacherKey)
    : [];

  if (teacherSubjects.length > 0) {
    // Prefer teacher subjects whose normalized base subject appears in the exam title
    const matchedByBase = teacherSubjects.filter((subj) => {
      const meta = parseSubjectMeta(subj);
      if (meta.isLashonOlim) return LASHON_OLIM_RE.test(normTitle);
      return (
        normTitle.includes(meta.baseSubject) ||
        (PHYSICS_RE.test(normTitle) && PHYSICS_RE.test(subj))
      );
    });

    if (matchedByBase.length === 1) {
      return matchedByBase[0];
    }

    // If multiple matched (e.g. a teacher teaches both פיסיקה-5 and פיסיקה 1 in grade י'),
    // check if all matched share the same unitLevel; if not, don't guess wrong level.
    if (matchedByBase.length > 1) {
      const uniqueUnits = new Set(
        matchedByBase.map((s) => parseSubjectMeta(s).unitLevel),
      );
      if (uniqueUnits.size === 1) {
        return matchedByBase[0];
      }
    }

    // If the teacher only teaches 1 subject in this class total, use it
    if (teacherSubjects.length === 1) {
      return teacherSubjects[0];
    }
  }

  // Fallback for יא'/יב' where פיסיקה-5 יח"ל is the ONLY physics track in the class
  if (PHYSICS_RE.test(normTitle) && (physics5Only || /שכבה\s*י["״׳']?[אב]/.test(normTitle))) {
    return 'פיסיקה-5 יח"ל';
  }

  return null;
}

/**
 * Determines whether a subject (or exam/change text) should be shown given the user's SubjectFilterConfig.
 */
export function shouldIncludeSubject(
  subjectText: string,
  filters: SubjectFilterConfig,
  extraText?: string,
): boolean {
  const combinedText = extraText ? `${subjectText} ${extraText}` : subjectText;
  const meta = parseSubjectMeta(subjectText);
  const extraMeta = extraText ? parseSubjectMeta(extraText) : null;
  const combinedMeta = extraText ? parseSubjectMeta(combinedText) : meta;

  // 1. Explicit toggle: לשון עולים
  if (
    (meta.isLashonOlim || extraMeta?.isLashonOlim || combinedMeta.isLashonOlim) &&
    !filters.includeLashonOlim
  ) {
    return false;
  }

  // 2. Explicit toggle: פיזיקה 5 יח"ל (matches both פיסיקה and פיזיקה)
  if (
    (meta.isPhysics5 || extraMeta?.isPhysics5 || combinedMeta.isPhysics5) &&
    !filters.includePhysics5
  ) {
    return false;
  }

  // 3. Per-subject יח"ל selection
  const baseForLookup =
    (extraMeta?.unitLevel ? extraMeta.baseSubject : null) ??
    meta.baseSubject ??
    combinedMeta.baseSubject;
  const selectedUnit =
    filters.unitLevels[meta.baseSubject] ??
    (extraMeta ? filters.unitLevels[extraMeta.baseSubject] : undefined) ??
    filters.unitLevels[baseForLookup];

  if (selectedUnit && selectedUnit !== 'all') {
    const detectedUnit =
      meta.unitLevel ?? extraMeta?.unitLevel ?? combinedMeta.unitLevel;
    if (detectedUnit !== null && detectedUnit !== selectedUnit) {
      return false;
    }
  }

  // 4. Hidden optional subjects / electives
  if (filters.hiddenSubjects.length > 0) {
    const hiddenSet = new Set(
      filters.hiddenSubjects.map((s) => parseSubjectMeta(s).baseSubject),
    );
    if (
      hiddenSet.has(meta.baseSubject) ||
      (extraMeta && hiddenSet.has(extraMeta.baseSubject)) ||
      filters.hiddenSubjects.includes(meta.raw)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Scans a ScheduleBundle (weeks + changes + exams) and extracts every subject,
 * its available יח"ל levels, and whether לשון עולים / פיזיקה 5 יח"ל exist in this class.
 */
export function detectSubjects(
  bundle: ScheduleBundle,
  targetClass?: ClassMatchTarget,
): DetectedSubjectsSummary {
  const map = new Map<
    string,
    {
      baseSubject: string;
      unitLevels: Set<string>;
      isLashonOlim: boolean;
      isPhysics5: boolean;
      lessonCount: number;
      teachers: Set<string>;
    }
  >();

  let hasLashonOlim = false;
  let hasPhysics5 = false;

  const record = (subject: string, teacher?: string, countWeight = 1) => {
    const trimmed = normalizeWhitespace(subject);
    if (!trimmed) return;
    const meta = parseSubjectMeta(trimmed);

    if (meta.isLashonOlim) hasLashonOlim = true;
    if (meta.isPhysics5) hasPhysics5 = true;

    let entry = map.get(meta.baseSubject);
    if (!entry) {
      entry = {
        baseSubject: meta.baseSubject,
        unitLevels: new Set<string>(),
        isLashonOlim: meta.isLashonOlim,
        isPhysics5: meta.isPhysics5,
        lessonCount: 0,
        teachers: new Set<string>(),
      };
      map.set(meta.baseSubject, entry);
    }

    if (meta.unitLevel) entry.unitLevels.add(meta.unitLevel);
    if (meta.isLashonOlim) entry.isLashonOlim = true;
    if (meta.isPhysics5) entry.isPhysics5 = true;
    entry.lessonCount += countWeight;
    if (teacher && teacher.trim()) {
      entry.teachers.add(teacher.trim());
    }
  };

  const allDays = [...bundle.weeks.current, ...bundle.weeks.next];
  const effectiveTarget =
    resolveClassTarget(targetClass) ??
    (bundle.className ? parseClassToken(bundle.className) : null);
  const { otherClassOnlyTeachers } = collectHomeroomTeacherSets(
    allDays,
    effectiveTarget,
  );

  for (const day of allDays) {
    for (const cell of day.cells) {
      const keptLessons = filterRawLessonHomeroomSiblings(
        cell.lessons,
        effectiveTarget,
      ).kept;
      const keptBaseline = filterRawLessonHomeroomSiblings(
        cell.baselineLessons,
        effectiveTarget,
      ).kept;

      for (const lesson of keptLessons) {
        record(lesson.subject, lesson.teacher, 1);
      }
      for (const baseline of keptBaseline) {
        record(baseline.subject, baseline.teacher, 0);
      }
      for (const change of cell.changes) {
        if (change.type === 'cancellation' && change.subject) {
          if (
            change.teacher &&
            otherClassOnlyTeachers.has(normalizeTeacherName(change.teacher))
          ) {
            continue;
          }
          record(change.subject, change.teacher, 1);
        }
      }
    }
  }

  for (const exam of bundle.exams) {
    const meta = parseSubjectMeta(exam.inferredSubject || exam.title);
    if (meta.isLashonOlim) hasLashonOlim = true;
    if (meta.isPhysics5) hasPhysics5 = true;
  }

  const allOptions: DetectedSubjectOption[] = Array.from(map.values())
    .map((entry) => {
      const unitLevels = Array.from(entry.unitLevels).sort(
        (a, b) => Number(a) - Number(b),
      );
      return {
        baseSubject: entry.baseSubject,
        displayName: entry.baseSubject,
        unitLevels,
        hasMultipleUnits: unitLevels.length > 1,
        isLashonOlim: entry.isLashonOlim,
        isPhysics5: entry.isPhysics5,
        lessonCount: entry.lessonCount,
        teachers: Array.from(entry.teachers).sort(),
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'he'));

  // Multi-unit subjects (e.g. אנגלית 4/5, מתמטיקה 3/4/5) exclude standalone פיזיקה 5 which has its own dedicated switch
  const multiUnitSubjects = allOptions.filter(
    (opt) => opt.hasMultipleUnits || (opt.unitLevels.length > 0 && !opt.isPhysics5),
  );

  const otherSubjects = allOptions.filter(
    (opt) =>
      !opt.isLashonOlim &&
      !(opt.isPhysics5 && !opt.hasMultipleUnits) &&
      !multiUnitSubjects.includes(opt),
  );

  return {
    multiUnitSubjects,
    otherSubjects,
    hasLashonOlim,
    hasPhysics5,
  };
}

export function getBellPeriod(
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

function findTeacherMatchingLessonIndex(
  lessons: RawLesson[],
  change: RawChange,
  excludedIndices: Set<number>,
): number {
  const targetTeacher = normalizeTeacherName(
    change.originalTeacher ?? change.teacher ?? '',
  );
  if (!targetTeacher) return -1;

  const targetSubject = normalizeWhitespace(change.subject ?? '');
  const targetMeta = targetSubject ? parseSubjectMeta(targetSubject) : null;
  const normTargetSubject = normalizeSubjectSpelling(targetSubject);

  // Priority 1: Teacher + subject match (supports reversed First/Last teacher names)
  if (targetSubject) {
    const idx = lessons.findIndex(
      (l, i) =>
        !excludedIndices.has(i) &&
        teachersMatch(l.teacher, targetTeacher) &&
        (normalizeSubjectSpelling(l.subject) === normTargetSubject ||
          getCanonicalSubjectMetaKey(l.subject) ===
            getCanonicalSubjectMetaKey(targetSubject) ||
          parseSubjectMeta(l.subject).baseSubject === targetMeta?.baseSubject),
    );
    if (idx !== -1) return idx;
  }

  // Priority 2: Teacher match (essential for TableFillChange & TableExamChange Case C!)
  // NOTE: For TableFillChange, targetTeacher is strictly originalTeacher — never substituteTeacher!
  return lessons.findIndex(
    (l, i) => !excludedIndices.has(i) && teachersMatch(l.teacher, targetTeacher),
  );
}

function findFallbackMatchingLessonIndices(
  lessons: RawLesson[],
  change: RawChange,
  excludedIndices: Set<number>,
): number[] {
  const targetSubject = normalizeWhitespace(change.subject ?? '');
  const targetMeta = targetSubject ? parseSubjectMeta(targetSubject) : null;
  const normTargetSubject = normalizeSubjectSpelling(targetSubject);

  // Priority 3: Subject match (for cancellation/exam without exact teacher match)
  if (targetSubject && targetMeta && change.type !== 'substitution') {
    const targetCanonical = getCanonicalSubjectMetaKey(targetSubject);
    // Prefer exact canonical subject + unitLevel match first (never mix 4 יח"ל with 5 יח"ל!)
    const exactUnitIdx = lessons.findIndex(
      (l, i) =>
        !excludedIndices.has(i) &&
        getCanonicalSubjectMetaKey(l.subject) === targetCanonical,
    );
    if (exactUnitIdx !== -1) return [exactUnitIdx];

    if (change.type === 'exam') {
      const idx = lessons.findIndex((l, i) => {
        if (excludedIndices.has(i)) return false;
        const lMeta = parseSubjectMeta(l.subject);
        return (
          normalizeSubjectSpelling(l.subject) === normTargetSubject ||
          lMeta.baseSubject === targetMeta.baseSubject ||
          normTargetSubject.includes(lMeta.baseSubject) ||
          lMeta.baseSubject.includes(targetMeta.baseSubject)
        );
      });
      if (idx !== -1) return [idx];
    }
  }

  // Priority 4: For exam/remote when only 1 unreplaced lesson exists in the cell
  if (change.type === 'exam' || change.type === 'remote') {
    const remaining = lessons
      .map((_, i) => i)
      .filter((i) => !excludedIndices.has(i));
    if (remaining.length === 1) {
      return [remaining[0]];
    }
  }

  return [];
}

function recoverSubjectForChange(
  change: RawChange,
  matchedLesson: RawLesson | null,
  cell: DayCell,
  teacherMap: Map<string, string[]>,
  originalTeacher: string | null,
): string {
  const direct = normalizeWhitespace(
    (change.type === 'cancellation'
      ? change.subject || matchedLesson?.subject
      : matchedLesson?.subject || change.subject) || '',
  );
  if (direct) return direct;

  if (originalTeacher) {
    // Read-only fallback into cell baselineLessons / active lessons by originalTeacher
    const cellHit =
      cell.baselineLessons.find((l) => teachersMatch(l.teacher, originalTeacher)) ??
      cell.lessons.find((l) => teachersMatch(l.teacher, originalTeacher));
    if (cellHit?.subject) return normalizeWhitespace(cellHit.subject);

    const candidates = getTeacherSubjects(teacherMap, originalTeacher);
    if (candidates.length === 1) {
      return candidates[0];
    }
    if (candidates.length > 1) {
      // Disambiguate using subjects present in this cell (baseline or active lessons)
      const cellKeys = new Set(
        [...cell.baselineLessons, ...cell.lessons].map((l) =>
          getCanonicalSubjectMetaKey(l.subject),
        ),
      );
      const narrowed = candidates.filter((subj) =>
        cellKeys.has(getCanonicalSubjectMetaKey(subj)),
      );
      if (narrowed.length > 0) {
        const uniqueKeys = new Set(narrowed.map(getCanonicalSubjectMetaKey));
        if (uniqueKeys.size === 1) {
          return narrowed[0];
        }
      }
    }
  }

  // Last-resort fallback for multi-teacher labs when baselineLessons wasn't provided
  // and originalTeacher wasn't in teacherMap: only when substituteTeacher matches an active
  // lesson in the cell and every active lesson shares ONE unit-less canonical subject
  // (never guesses across יח"ל tracks like אנגלית 4 vs 5).
  if (
    change.type === 'substitution' &&
    change.substituteTeacher &&
    cell.lessons.length > 0
  ) {
    const uniqueCellKeys = new Set(
      cell.lessons.map((l) => getCanonicalSubjectMetaKey(l.subject)),
    );
    if (uniqueCellKeys.size === 1) {
      const sample = cell.lessons[0];
      const sampleMeta = parseSubjectMeta(sample.subject);
      if (
        sampleMeta.unitLevel === null &&
        cell.lessons.some((l) =>
          teachersMatch(l.teacher, change.substituteTeacher!),
        )
      ) {
        return normalizeWhitespace(sample.subject);
      }
    }
  }

  return '';
}

interface CellBuildContext {
  teacherMap: Map<string, string[]>;
  physics5Only: boolean;
  targetClass: ParsedClassRef | null;
  otherClassOnlyTeachers: Set<string>;
}

function getBlockHomeroomGroupKey(
  block: ScheduleBlock,
  includeHourSpan: boolean,
): string | null {
  if (block.changeType === 'event' || block.changeType === 'remote') {
    return null;
  }
  const base = normalizeSubjectSpelling(
    block.baseSubject || parseSubjectMeta(block.subject).baseSubject,
  ).toLowerCase();
  const unit = block.unitLevel ?? parseSubjectMeta(block.subject).unitLevel ?? '';
  const subjectKey = `${base}|u:${unit}`;
  return includeHourSpan
    ? `${block.startHour}:${block.endHour}|${subjectKey}`
    : subjectKey;
}

function getBlockHomeroomRoom(block: ScheduleBlock): string {
  // For substitutions, the original lesson's room identifies which homeroom class owns the slot
  // (the substitute teacher may temporarily hold the lesson in another room).
  if (block.changeType === 'substitution') {
    return block.originalLesson?.room || block.room;
  }
  return block.room || block.originalLesson?.room || '';
}

/**
 * When multiple blocks in the same cell/hour share the exact same canonical subject & unit level
 * (e.g. מתמטיקה-3 יח"ל across 54 - יב5, 56 יב 4, 55 יב-3, 40 יב-2) AND at least one block matches
 * targetClass via extractRoomClass(room), drops the sibling blocks belonging to other classes.
 * Distinct unit levels (e.g. 3/4/5 יח"ל) are NEVER dropped against each other.
 */
function filterBlockHomeroomSiblings(
  blocks: ScheduleBlock[],
  targetClass: ParsedClassRef | null,
  includeHourSpan: boolean,
): ScheduleBlock[] {
  if (!targetClass || blocks.length <= 1) return blocks;
  const targetKey = normalizeClassKey(targetClass);

  const ownMatchGroups = new Set<string>();
  for (const block of blocks) {
    const groupKey = getBlockHomeroomGroupKey(block, includeHourSpan);
    if (!groupKey) continue;
    const rc = extractRoomClass(getBlockHomeroomRoom(block));
    if (rc && normalizeClassKey(rc.classRef) === targetKey) {
      ownMatchGroups.add(groupKey);
    }
  }

  if (ownMatchGroups.size === 0) return blocks;

  return blocks.filter((block) => {
    const groupKey = getBlockHomeroomGroupKey(block, includeHourSpan);
    if (!groupKey || !ownMatchGroups.has(groupKey)) return true;
    const rc = extractRoomClass(getBlockHomeroomRoom(block));
    if (rc && normalizeClassKey(rc.classRef) !== targetKey) {
      return false;
    }
    return true;
  });
}

function buildCellBlocks(
  cell: DayCell,
  dayIndex: number,
  dateFull: string,
  period: BellPeriod,
  filters: SubjectFilterConfig,
  ctx: CellBuildContext,
): ScheduleBlock[] {
  const blocks: ScheduleBlock[] = [];
  const replacedActiveIndices = new Set<number>();
  const usedBaselineIndices = new Set<number>();
  const suppressedSubjectKeys = new Set<string>();
  const suppressedOriginalTeachers = new Set<string>();

  // 1. Process all in-cell changes first and match/replace baseline or active lessons in-place
  for (let cIdx = 0; cIdx < cell.changes.length; cIdx++) {
    const change = cell.changes[cIdx];

    // Check otherClassOnlyTeachers BEFORE mutating replacedActiveIndices / usedBaselineIndices
    // so an excluded other-class change never suppresses our own class's normal lesson.
    const preliminaryTeacher =
      change.type === 'substitution'
        ? (change.originalTeacher ?? change.teacher ?? '')
        : (change.teacher ?? '');
    if (
      (change.type === 'cancellation' ||
        change.type === 'substitution' ||
        change.type === 'exam') &&
      preliminaryTeacher &&
      hasTeacherInSet(ctx.otherClassOnlyTeachers, preliminaryTeacher)
    ) {
      continue;
    }

    let matchedLessons: RawLesson[] = [];
    if (change.type === 'event') {
      // TableEventChange replaces ALL lessons in that cell (confirmed in 77/77 live cells)
      const activeAll = cell.lessons
        .map((_, i) => i)
        .filter((i) => !replacedActiveIndices.has(i));
      if (activeAll.length > 0) {
        for (const idx of activeAll) replacedActiveIndices.add(idx);
        matchedLessons = activeAll.map((idx) => cell.lessons[idx]);
      } else {
        const baseAll = cell.baselineLessons
          .map((_, i) => i)
          .filter((i) => !usedBaselineIndices.has(i));
        for (const idx of baseAll) usedBaselineIndices.add(idx);
        matchedLessons = baseAll.map((idx) => cell.baselineLessons[idx]);
      }
    } else {
      // Prefer exact teacher match in active lessons, then baseline lessons, BEFORE falling back
      // to subject-only matching (prevents matching a co-teacher when the actual teacher is in baseline).
      const activeTeacherIdx = findTeacherMatchingLessonIndex(
        cell.lessons,
        change,
        replacedActiveIndices,
      );
      if (activeTeacherIdx !== -1) {
        replacedActiveIndices.add(activeTeacherIdx);
        matchedLessons = [cell.lessons[activeTeacherIdx]];
      } else {
        const baseTeacherIdx = findTeacherMatchingLessonIndex(
          cell.baselineLessons,
          change,
          usedBaselineIndices,
        );
        if (baseTeacherIdx !== -1) {
          usedBaselineIndices.add(baseTeacherIdx);
          matchedLessons = [cell.baselineLessons[baseTeacherIdx]];
        } else {
          const activeFallback = findFallbackMatchingLessonIndices(
            cell.lessons,
            change,
            replacedActiveIndices,
          );
          if (activeFallback.length > 0) {
            for (const idx of activeFallback) replacedActiveIndices.add(idx);
            matchedLessons = activeFallback.map((idx) => cell.lessons[idx]);
          } else {
            const baseFallback = findFallbackMatchingLessonIndices(
              cell.baselineLessons,
              change,
              usedBaselineIndices,
            );
            if (baseFallback.length > 0) {
              for (const idx of baseFallback) usedBaselineIndices.add(idx);
              matchedLessons = baseFallback.map((idx) => cell.baselineLessons[idx]);
            }
          }
        }
      }
    }

    const matchedLesson: RawLesson | null =
      change.type === 'event'
        ? (filterRawLessonHomeroomSiblings(matchedLessons, ctx.targetClass).kept.find((l) =>
            shouldIncludeSubject(l.subject, filters),
          ) ?? null)
        : (matchedLessons[0] ?? null);

    const originalLesson: OriginalLessonRef | null = matchedLesson
      ? {
          subject: matchedLesson.subject,
          teacher: matchedLesson.teacher,
          room: matchedLesson.room,
        }
      : null;

    let displaySubject = '';
    let teacher = '';
    let room = '';
    let changeDetails: string | null = null;
    let substituteTeacher: string | null = null;
    let originalTeacher: string | null = null;
    let inferredSubject: string | null = null;
    let resolvedSubjectForSuppression = '';

    if (change.type === 'cancellation') {
      originalTeacher = change.teacher || matchedLesson?.teacher || null;
      if (
        originalTeacher &&
        hasTeacherInSet(ctx.otherClassOnlyTeachers, originalTeacher)
      ) {
        continue;
      }
      const recoveredSubject = recoverSubjectForChange(
        change,
        matchedLesson,
        cell,
        ctx.teacherMap,
        originalTeacher,
      );
      resolvedSubjectForSuppression = recoveredSubject;
      inferredSubject = recoveredSubject || null;
      displaySubject = recoveredSubject || 'שיעור מבוטל';
      teacher = originalTeacher || '';
      room = matchedLesson?.room || '';
      changeDetails = teacher ? `שיעור מבוטל • ${teacher}` : 'שיעור מבוטל';
    } else if (change.type === 'substitution') {
      const isNonArrowFill =
        !change.substituteTeacher &&
        Boolean(change.originalTeacher) &&
        normalizeWhitespace(change.originalTeacher ?? '') ===
          normalizeWhitespace(change.rawText);

      originalTeacher = isNonArrowFill
        ? (matchedLesson?.teacher ?? null)
        : (change.originalTeacher || matchedLesson?.teacher || null);
      substituteTeacher = change.substituteTeacher || null;
      if (
        originalTeacher &&
        hasTeacherInSet(ctx.otherClassOnlyTeachers, originalTeacher)
      ) {
        continue;
      }

      const recoveredSubject = isNonArrowFill
        ? (matchedLesson?.subject || change.subject || '')
        : recoverSubjectForChange(
            change,
            matchedLesson,
            cell,
            ctx.teacherMap,
            originalTeacher,
          );
      resolvedSubjectForSuppression = recoveredSubject;
      inferredSubject = recoveredSubject || null;

      displaySubject =
        recoveredSubject ||
        (isNonArrowFill
          ? change.rawText
          : originalTeacher
            ? `שיעור (${originalTeacher})`
            : 'החלפת מורה');
      teacher = substituteTeacher || originalTeacher || '';
      room = change.room || matchedLesson?.room || '';
      changeDetails = isNonArrowFill
        ? change.rawText
        : originalTeacher
          ? `מילוי מקום ${substituteTeacher ?? ''} (במקום ${originalTeacher})`.trim()
          : `מילוי מקום ${substituteTeacher ?? ''}`.trim();
    } else if (change.type === 'exam') {
      displaySubject = change.title || change.subject || 'מבחן';
      teacher = change.teacher || matchedLesson?.teacher || '';
      room = change.room || matchedLesson?.room || '';
      changeDetails = teacher ? `מבחן • לקבוצה של ${teacher}` : 'מבחן';
      if (teacher && hasTeacherInSet(ctx.otherClassOnlyTeachers, teacher)) {
        continue;
      }
      if (
        ctx.targetClass &&
        !doesExamMatchClass(
          { classes: '', title: displaySubject, teacherGroup: change.teacher ?? null },
          ctx.targetClass,
          null,
        )
      ) {
        continue;
      }
      inferredSubject = inferExamSubject(
        displaySubject,
        change.teacher,
        ctx.teacherMap,
        ctx.physics5Only,
      );
    } else if (change.type === 'remote') {
      displaySubject = change.title || matchedLesson?.subject || 'שיעור מרחוק';
      teacher = change.teacher || matchedLesson?.teacher || '';
      room = 'מרחוק';
      changeDetails = 'למידה מרחוק';
    } else {
      // School-wide event replaces all lessons in the cell; never inherit an arbitrary baseline teacher/room
      // (which previously differed between adjacent hours and prevented merging consecutive event periods!)
      // and NEVER filter it out by subject / יח"ל / לשון עולים / פיזיקה filters!
      displaySubject = change.title || change.subject || 'אירוע';
      teacher = change.teacher || '';
      room = change.room || '';
      changeDetails = 'אירוע בית ספרי';

      if (ctx.targetClass) {
        const titleClasses = extractExplicitTitleClasses(displaySubject);
        if (
          titleClasses.size > 0 &&
          !titleClasses.has(normalizeClassKey(ctx.targetClass))
        ) {
          continue;
        }
        const titleGrades = extractTitleGrades(displaySubject);
        if (
          titleGrades.size > 0 &&
          !titleGrades.has(ctx.targetClass.grade)
        ) {
          continue;
        }
      }
    }

    let baseSubject = displaySubject;
    let unitLevel: string | null = null;
    if (change.type !== 'event') {
      const filterSubjectSource =
        inferredSubject ||
        (change.type === 'substitution' && matchedLesson?.subject
          ? matchedLesson.subject
          : displaySubject);
      const extraFilterText =
        filterSubjectSource !== displaySubject
          ? displaySubject
          : originalLesson && originalLesson.subject !== filterSubjectSource
            ? originalLesson.subject
            : undefined;

      if (!shouldIncludeSubject(filterSubjectSource, filters, extraFilterText)) {
        continue;
      }
      const meta = parseSubjectMeta(filterSubjectSource);
      baseSubject = meta.baseSubject;
      unitLevel = meta.unitLevel;
    }

    // Strict in-place replacement: for cancellations & substitutions, suppress ALL remaining
    // .TTLesson entries in this cell belonging to the same (canonicalSubject, unitLevel) or
    // originalTeacher (e.g. co-teachers of a multi-instructor lab), while preserving parallel
    // lessons of DIFFERENT subjects or DIFFERENT יח"ל levels!
    if (change.type === 'cancellation' || change.type === 'substitution') {
      if (resolvedSubjectForSuppression) {
        suppressedSubjectKeys.add(
          getCanonicalSubjectMetaKey(resolvedSubjectForSuppression),
        );
      }
      if (originalTeacher) {
        suppressedOriginalTeachers.add(normalizeTeacherName(originalTeacher));
      }
    }

    const originalLessons: OriginalLessonRef[] | undefined = originalLesson
      ? [originalLesson]
      : change.type === 'cancellation' && (resolvedSubjectForSuppression || teacher)
        ? [{ subject: resolvedSubjectForSuppression || displaySubject, teacher, room }]
        : undefined;

    blocks.push({
      id: `blk-${dayIndex}-${cell.hour}-chg-${cIdx}`,
      dayIndex,
      dateFull,
      startHour: cell.hour,
      endHour: cell.hour,
      startTime: period.startTime,
      endTime: period.endTime,
      periodCount: 1,
      subject: displaySubject,
      baseSubject,
      unitLevel,
      teacher,
      room,
      changeType: change.type,
      changeBadgeHe: CHANGE_BADGE_HE[change.type],
      changeDetails,
      substituteTeacher,
      originalTeacher,
      isReplaced: true,
      originalLesson,
      originalLessons,
      remoteUrl: change.remoteUrl ?? null,
      rawChangeText: change.rawText,
    });
  }

  // 2. Add remaining un-replaced regular lessons
  for (let lIdx = 0; lIdx < cell.lessons.length; lIdx++) {
    if (replacedActiveIndices.has(lIdx)) continue;
    const lesson = cell.lessons[lIdx];
    if (
      suppressedSubjectKeys.size > 0 &&
      suppressedSubjectKeys.has(getCanonicalSubjectMetaKey(lesson.subject))
    ) {
      continue;
    }
    if (
      suppressedOriginalTeachers.size > 0 &&
      lesson.teacher &&
      hasTeacherInSet(suppressedOriginalTeachers, lesson.teacher)
    ) {
      continue;
    }
    if (!shouldIncludeSubject(lesson.subject, filters)) continue;

    const meta = parseSubjectMeta(lesson.subject);
    blocks.push({
      id: `blk-${dayIndex}-${cell.hour}-les-${lIdx}`,
      dayIndex,
      dateFull,
      startHour: cell.hour,
      endHour: cell.hour,
      startTime: period.startTime,
      endTime: period.endTime,
      periodCount: 1,
      subject: lesson.subject,
      baseSubject: meta.baseSubject,
      unitLevel: meta.unitLevel,
      teacher: lesson.teacher,
      room: lesson.room,
      changeType: 'none',
      changeBadgeHe: null,
      changeDetails: null,
      substituteTeacher: null,
      originalTeacher: null,
      isReplaced: false,
      originalLesson: null,
      remoteUrl: null,
      rawChangeText: null,
    });
  }

  return filterBlockHomeroomSiblings(blocks, ctx.targetClass, false);
}

function mergeUniqueListText(existing: string, incoming: string, sep: string): string {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const add = (raw: string) => {
    for (const part of raw.split(sep)) {
      const cleaned = normalizeWhitespace(part);
      if (!cleaned) continue;
      const key = cleaned.replace(/["״'׳]/g, '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        ordered.push(cleaned);
      }
    }
  };
  add(existing);
  add(incoming);
  return ordered.join(sep);
}

function getCanonicalSubjectKey(block: ScheduleBlock): string {
  if (block.changeType === 'exam') {
    return [
      normalizeSubjectSpelling(block.subject)
        .replace(/["״׳']/g, '"')
        .toLowerCase(),
      `u:${block.unitLevel ?? ''}`,
    ].join('|');
  }
  if (block.changeType === 'event' || block.changeType === 'remote') {
    return normalizeSubjectSpelling(block.subject)
      .replace(/["״׳']/g, '"')
      .toLowerCase();
  }
  const meta = parseSubjectMeta(block.subject);
  return [
    meta.normalizedKey,
    `u:${meta.unitLevel ?? ''}`,
    `o:${meta.isLashonOlim ? 1 : 0}`,
    `p5:${meta.isPhysics5 ? 1 : 0}`,
  ].join('|');
}

function getCoreMergeSignature(block: ScheduleBlock): string {
  // Consecutive or parallel cancellations compress into ONE single cancellation rectangle
  // (since cancellation cards hide the subject name and preserve all details in originalLessons).
  if (block.changeType === 'cancellation') {
    return 'cancellation';
  }
  // Consecutive or parallel substitutions of the same canonical subject & unit level compress
  // into ONE single substitution rectangle even when substituteTeacher / originalTeacher varies
  // across adjacent hours (e.g. Hour 3 sub A -> Hour 4 sub B for the same lab).
  if (block.changeType === 'substitution') {
    return `${getCanonicalSubjectKey(block)}||substitution`;
  }
  const parts = [getCanonicalSubjectKey(block), block.changeType];
  if (block.changeType === 'remote') {
    parts.push(block.remoteUrl ?? '');
  }
  return parts.join('||');
}

function collectOriginalLessonRefs(block: ScheduleBlock): OriginalLessonRef[] {
  if (block.originalLessons && block.originalLessons.length > 0) {
    return block.originalLessons;
  }
  if (block.originalLesson) {
    return [block.originalLesson];
  }
  if (block.changeType === 'cancellation' && (block.subject || block.teacher)) {
    return [{ subject: block.subject, teacher: block.teacher, room: block.room }];
  }
  return [];
}

function mergeOriginalLessonRefs(
  a: ScheduleBlock,
  b: ScheduleBlock,
): OriginalLessonRef[] | undefined {
  const combined = [...collectOriginalLessonRefs(a), ...collectOriginalLessonRefs(b)];
  if (combined.length === 0) return undefined;
  const seen = new Set<string>();
  const out: OriginalLessonRef[] = [];
  for (const ref of combined) {
    const key = [
      normalizeSubjectSpelling(ref.subject).toLowerCase(),
      normalizeTeacherName(ref.teacher),
      normalizeWhitespace(ref.room).toLowerCase(),
    ].join('|');
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ ...ref });
    }
  }
  return out;
}

function updateMergedChangeDetails(target: ScheduleBlock): void {
  if (target.changeType === 'cancellation') {
    target.changeDetails = target.teacher
      ? `שיעור מבוטל • ${target.teacher}`
      : 'שיעור מבוטל';
  } else if (target.changeType === 'substitution') {
    if (target.substituteTeacher) {
      target.changeDetails = target.originalTeacher
        ? `מילוי מקום ${target.substituteTeacher} (במקום ${target.originalTeacher})`
        : `מילוי מקום ${target.substituteTeacher}`;
    }
  } else if (target.changeType === 'exam') {
    target.changeDetails = target.teacher
      ? `מבחן • לקבוצה של ${target.teacher}`
      : 'מבחן';
  }
}

function mergeBlockInto(
  target: ScheduleBlock,
  incoming: ScheduleBlock,
  extendSpan: boolean,
): void {
  if (extendSpan) {
    target.endHour = incoming.endHour;
    target.endTime = incoming.endTime;
    target.periodCount = target.endHour - target.startHour + 1;
    target.id = `${target.id}-${incoming.endHour}`;
  }

  if (
    target.changeType === 'cancellation' &&
    getCanonicalSubjectKey(target) !== getCanonicalSubjectKey(incoming)
  ) {
    target.subject = mergeUniqueListText(target.subject, incoming.subject, ' • ');
    target.baseSubject = mergeUniqueListText(
      target.baseSubject,
      incoming.baseSubject,
      ' • ',
    );
    if (target.unitLevel !== incoming.unitLevel) {
      target.unitLevel = null;
    }
  }

  target.teacher = mergeUniqueListText(target.teacher, incoming.teacher, ', ');
  target.room = mergeUniqueListText(target.room, incoming.room, ' • ');

  if (incoming.originalTeacher) {
    target.originalTeacher = mergeUniqueListText(
      target.originalTeacher ?? '',
      incoming.originalTeacher,
      ', ',
    );
  }
  if (incoming.substituteTeacher) {
    target.substituteTeacher = mergeUniqueListText(
      target.substituteTeacher ?? '',
      incoming.substituteTeacher,
      ', ',
    );
  }
  if (incoming.rawChangeText) {
    target.rawChangeText = mergeUniqueListText(
      target.rawChangeText ?? '',
      incoming.rawChangeText,
      ' • ',
    );
  }

  const mergedRefs = mergeOriginalLessonRefs(target, incoming);
  if (mergedRefs && mergedRefs.length > 0) {
    target.originalLessons = mergedRefs;
    if (!target.originalLesson) {
      target.originalLesson = mergedRefs[0];
    }
  }

  updateMergedChangeDetails(target);
}

/**
 * Compresses parallel identical-subject groups in the same hour AND consecutive hours
 * (hour, hour + 1, hour + 2, ...) of the same subject/unit-level/changeType into a single
 * clean ScheduleBlock spanning startHour..endHour and startTime..endTime.
 *
 * Consecutive cancellations always compress into ONE single cancellation block (preserving
 * all original lesson details in `originalLessons`). Consecutive substitutions of the same
 * canonical subject/unitLevel compress into ONE single substitution block even if the
 * substitute teacher varies between adjacent hours.
 *
 * Different unit levels (e.g. אנגלית-4 יח"ל vs אנגלית-5 יח"ל) and different changeTypes
 * (e.g. normal vs cancelled) are NEVER merged together.
 */
export function mergeConsecutiveBlocks(
  blocks: ScheduleBlock[],
  targetClass?: ClassMatchTarget,
): ScheduleBlock[] {
  const targetRef = resolveClassTarget(targetClass);
  const filtered = filterBlockHomeroomSiblings(blocks, targetRef, true);
  const sorted = [...filtered].sort((a, b) => a.startHour - b.startHour);

  // Step 1: Coalesce identical-subject parallel teacher/room groups within the exact same hour span
  // (e.g. labs with 3-8 instructors, PE boys+girls, split-teacher groups of the exact same subject & unit level)
  const perHour: ScheduleBlock[] = [];
  for (const block of sorted) {
    const coreSig = getCoreMergeSignature(block);
    const sameSpanTarget = perHour.find(
      (prev) =>
        prev.startHour === block.startHour &&
        prev.endHour === block.endHour &&
        getCoreMergeSignature(prev) === coreSig,
    );

    if (sameSpanTarget) {
      mergeBlockInto(sameSpanTarget, block, false);
    } else {
      perHour.push({
        ...block,
        originalLessons: block.originalLessons
          ? block.originalLessons.map((ref) => ({ ...ref }))
          : undefined,
      });
    }
  }

  // Step 2: Merge consecutive hours (prev.endHour + 1 === block.startHour) for the same subject/changeType,
  // even if room is omitted/formatted differently or teachers vary between adjacent periods.
  const result: ScheduleBlock[] = [];
  for (const block of perHour) {
    const coreSig = getCoreMergeSignature(block);
    const blockTeacher = normalizeTeacherName(block.teacher);
    const blockRoom = normalizeWhitespace(block.room);

    const candidates = result.filter(
      (prev) =>
        prev.endHour + 1 === block.startHour &&
        getCoreMergeSignature(prev) === coreSig,
    );

    const mergeTarget =
      candidates.find(
        (prev) =>
          normalizeTeacherName(prev.teacher) === blockTeacher &&
          normalizeWhitespace(prev.room) === blockRoom,
      ) ??
      candidates.find(
        (prev) => normalizeTeacherName(prev.teacher) === blockTeacher,
      ) ??
      candidates[0];

    if (mergeTarget) {
      mergeBlockInto(mergeTarget, block, true);
    } else {
      result.push({
        ...block,
        originalLessons: block.originalLessons
          ? block.originalLessons.map((ref) => ({ ...ref }))
          : undefined,
      });
    }
  }

  return result;
}

export type ScheduleProcessingOptions = Pick<
  UserSettings,
  'showZeroHour' | 'subjectFilters'
> & {
  combineConsecutive?: boolean;
};

export function processDaySchedule(
  rawDay: RawDaySchedule,
  bellSchedule: BellPeriod[],
  settings: ScheduleProcessingOptions,
  contextWeeks?: RawDaySchedule[],
  targetClass?: ClassMatchTarget,
): DaySchedule {
  const weeks = contextWeeks && contextWeeks.length > 0 ? contextWeeks : [rawDay];
  const targetRef = resolveClassTarget(targetClass);
  const { otherClassOnlyTeachers } = collectHomeroomTeacherSets(weeks, targetRef);
  const ctx: CellBuildContext = {
    teacherMap: buildTeacherSubjectMap(weeks, targetRef),
    physics5Only: isPhysics5OnlyClass(weeks),
    targetClass: targetRef,
    otherClassOnlyTeachers,
  };

  const sortedCells = [...rawDay.cells].sort((a, b) => a.hour - b.hour);
  const rawBlocks: ScheduleBlock[] = [];

  for (const cell of sortedCells) {
    if (cell.hour === 0 && !settings.showZeroHour) continue;
    const period = getBellPeriod(bellSchedule, cell.hour);
    const cellBlocks = buildCellBlocks(
      cell,
      rawDay.dayIndex,
      rawDay.dateFull,
      period,
      settings.subjectFilters,
      ctx,
    );
    rawBlocks.push(...cellBlocks);
  }

  // Always compress parallel & consecutive identical subjects cleanly (uncompressed mode removed)
  const finalBlocks = mergeConsecutiveBlocks(rawBlocks, ctx.targetClass);

  const hasCancellations = finalBlocks.some(
    (b) => b.changeType === 'cancellation',
  );
  const hasSubstitutions = finalBlocks.some(
    (b) => b.changeType === 'substitution',
  );
  const hasExams = finalBlocks.some((b) => b.changeType === 'exam');
  const hasEvents = finalBlocks.some(
    (b) => b.changeType === 'event' || b.changeType === 'remote',
  );

  return {
    dayIndex: rawDay.dayIndex,
    dayName: rawDay.dayName,
    dateShort: rawDay.dateShort,
    dateFull: rawDay.dateFull,
    isoDate: rawDay.isoDate,
    holiday: rawDay.holiday,
    blocks: finalBlocks,
    hasCancellations,
    hasSubstitutions,
    hasExams,
    hasEvents,
    hasAnyChange: hasCancellations || hasSubstitutions || hasExams || hasEvents,
  };
}

export function processWeekSchedule(
  rawDays: RawDaySchedule[],
  bellSchedule: BellPeriod[],
  settings: ScheduleProcessingOptions,
  targetClass?: ClassMatchTarget,
): DaySchedule[] {
  return rawDays.map((day) =>
    processDaySchedule(day, bellSchedule, settings, rawDays, targetClass),
  );
}

export function mergeConsecutiveChanges(
  changes: ScheduleChangeItem[],
): ScheduleChangeItem[] {
  const sorted = [...changes].sort(
    (a, b) => a.isoDate.localeCompare(b.isoDate) || a.hour - b.hour,
  );
  const result: ScheduleChangeItem[] = [];

  for (const item of sorted) {
    const itemEnd = item.endHour ?? item.hour;
    const target = result.find((prev) => {
      const prevEnd = prev.endHour ?? prev.hour;
      return (
        prev.isoDate === item.isoDate &&
        prevEnd + 1 === item.hour &&
        prev.type === item.type &&
        normalizeSubjectSpelling(prev.subject) ===
          normalizeSubjectSpelling(item.subject) &&
        teachersMatch(prev.teacher, item.teacher)
      );
    });

    if (target) {
      target.endHour = itemEnd;
      target.endTime = item.endTime;
      if (item.substituteTeacher) {
        target.substituteTeacher = mergeUniqueListText(
          target.substituteTeacher ?? '',
          item.substituteTeacher,
          ', ',
        );
      }
      if (item.room) {
        target.room = mergeUniqueListText(target.room ?? '', item.room, ' • ');
      }
    } else {
      result.push({ ...item });
    }
  }

  return result;
}

export function filterChanges(
  changes: ScheduleChangeItem[],
  filters: SubjectFilterConfig,
  _combineConsecutive = true,
  bundle?: ScheduleBundle,
  targetClass?: ClassMatchTarget,
): ScheduleChangeItem[] {
  const allWeeks = bundle
    ? [...bundle.weeks.current, ...bundle.weeks.next]
    : [];
  const effectiveTarget =
    resolveClassTarget(targetClass) ??
    (bundle?.className ? parseClassToken(bundle.className) : null);
  const { otherClassOnlyTeachers } =
    allWeeks.length > 0 && effectiveTarget
      ? collectHomeroomTeacherSets(allWeeks, effectiveTarget)
      : { otherClassOnlyTeachers: new Set<string>() };

  const filtered = changes.filter((item) => {
    if (
      item.teacher &&
      hasTeacherInSet(otherClassOnlyTeachers, item.teacher)
    ) {
      return false;
    }
    const text = item.subject || item.rawText;
    return shouldIncludeSubject(text, filters, item.rawText);
  });
  return mergeConsecutiveChanges(filtered);
}

/**
 * Extracts a class reference embedded inside a room label (e.g. "40 יב-2", "55 יב-3",
 * "56 יב 4", "54 - יב5", "41-יב 6", "52 הקבצה יב-1", "79 ט-1").
 * Returns null for general labs/rooms like "06 מע' רובוטיקה" or "20 מע' מחשבים".
 */
export function extractRoomClass(
  room: string | null | undefined,
): { classRef: ParsedClassRef; isHakbatza: boolean } | null {
  if (!room || !room.trim()) return null;
  const cleaned = room.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const isHakbatza = /הקבצ/.test(cleaned);
  const re =
    /(?:^|[^\u0590-\u05ff\d])(י["״׳']?[אבגד]|ט|י)['״׳"]?\s*[-–—]?\s*([1-6])(?=$|[^\u0590-\u05ff\d])/;
  const m = cleaned.match(re);
  if (!m) return null;
  const grade = m[1].replace(/["״׳']/g, '') as GradeGroup;
  const classNumber = Number.parseInt(m[2], 10);
  if (!ORDERED_GRADES.includes(grade) || !Number.isFinite(classNumber)) return null;
  return { classRef: { grade, classNumber }, isHakbatza };
}

export interface ExamClassScopeInfo {
  isAllClasses: boolean;
  labelHe: string;
}

/**
 * Classifies an exam as either specific to the user's selected class ("כיתה יב' - 2")
 * or broad/unscoped ("לכל הכיתות") when no specific class is attached or it applies across classes.
 */
export function getExamClassScope(
  exam: Pick<ExamItem, 'classes' | 'title' | 'room' | 'examScope'>,
  selectedClassName?: string,
): ExamClassScopeInfo {
  if (exam.examScope === 'all_classes') {
    return { isAllClasses: true, labelHe: 'לכל הכיתות' };
  }
  if (exam.examScope === 'class') {
    return {
      isAllClasses: false,
      labelHe: selectedClassName ? `כיתה ${selectedClassName}` : 'לכיתה שלך',
    };
  }
  const parsedClasses = parseClassesList(exam.classes ?? '');
  const titleClasses = extractExplicitTitleClasses(exam.title ?? '');
  if (parsedClasses.size === 0 && titleClasses.size === 0) {
    return { isAllClasses: true, labelHe: 'לכל הכיתות' };
  }
  if (parsedClasses.size > 1 && titleClasses.size === 0) {
    return { isAllClasses: true, labelHe: 'לכל הכיתות' };
  }
  return {
    isAllClasses: false,
    labelHe: selectedClassName ? `כיתה ${selectedClassName}` : 'לכיתה שלך',
  };
}

function getExamDedupeKey(exam: ExamItem): string {
  const base = exam.inferredSubject || exam.subject || exam.title;
  const meta = parseSubjectMeta(base);
  const subjectPart = meta.normalizedKey || normalizeSubjectSpelling(exam.title).toLowerCase();
  const unitPart = meta.unitLevel ?? '';
  return `${exam.isoDate}|${exam.startHour}|${exam.endHour}|${subjectPart}|${unitPart}`;
}

export function filterExams(
  exams: ExamItem[],
  filters: SubjectFilterConfig,
  bundle?: ScheduleBundle,
  targetClass?: ClassMatchTarget,
): ExamItem[] {
  const allWeeks = bundle
    ? [...bundle.weeks.current, ...bundle.weeks.next]
    : [];
  const effectiveTarget =
    resolveClassTarget(targetClass) ??
    (bundle?.className ? parseClassToken(bundle.className) : null);
  const teacherMap =
    allWeeks.length > 0
      ? buildTeacherSubjectMap(allWeeks, effectiveTarget)
      : null;
  const physics5Only = allWeeks.length > 0 ? isPhysics5OnlyClass(allWeeks) : false;
  const targetKey = effectiveTarget ? normalizeClassKey(effectiveTarget) : null;

  const matched: ExamItem[] = [];
  for (const exam of exams) {
    if (effectiveTarget && !doesExamMatchClass(exam, effectiveTarget, teacherMap)) {
      continue;
    }
    const inferred =
      exam.inferredSubject ??
      (teacherMap
        ? inferExamSubject(exam.title, exam.teacherGroup, teacherMap, physics5Only)
        : null);
    const primary = inferred || exam.title;
    const extra = inferred ? `${exam.title} ${exam.subject}` : exam.subject;
    if (!shouldIncludeSubject(primary, filters, extra)) {
      continue;
    }
    matched.push(inferred && !exam.inferredSubject ? { ...exam, inferredSubject: inferred } : { ...exam });
  }

  // Group identical exam slots (same date, hours, subject, unit level) to:
  // 1) Drop sibling homeroom rows belonging to OTHER classes (e.g. "54 - יב5", "56 יב 4", "55 יב-3")
  //    whenever the user's own class has its own room row ("40 יב-2").
  // 2) Coalesce duplicate multi-teacher rows of the exact same exam into one clean card.
  // 3) Tag each exam cleanly as 'class' vs 'all_classes' ("לכל הכיתות").
  const groupOrder: string[] = [];
  const groups = new Map<string, ExamItem[]>();
  for (const ex of matched) {
    const key = getExamDedupeKey(ex);
    const list = groups.get(key);
    if (list) {
      list.push(ex);
    } else {
      groupOrder.push(key);
      groups.set(key, [ex]);
    }
  }

  const result: ExamItem[] = [];
  for (const key of groupOrder) {
    const items = groups.get(key)!;
    let selectedItems = items;
    let matchedOwnHomeroom = false;

    if (targetKey && items.length > 1) {
      const ownRoomRows = items.filter((ex) => {
        const rc = extractRoomClass(ex.room);
        return rc !== null && normalizeClassKey(rc.classRef) === targetKey;
      });
      if (ownRoomRows.length > 0) {
        selectedItems = ownRoomRows;
        matchedOwnHomeroom = true;
      }
    }

    const first = selectedItems[0];
    const mergedTeacher = selectedItems.reduce(
      (acc, cur) => (cur.teacherGroup ? mergeUniqueListText(acc, cur.teacherGroup, ' • ') : acc),
      '',
    );
    const mergedRoom = selectedItems.reduce(
      (acc, cur) => (cur.room ? mergeUniqueListText(acc, cur.room, ' • ') : acc),
      '',
    );

    const parsedClasses = parseClassesList(first.classes ?? '');
    const titleClasses = extractExplicitTitleClasses(first.title ?? '');
    const isAllClasses =
      !matchedOwnHomeroom &&
      (parsedClasses.size === 0 || (parsedClasses.size > 1 && titleClasses.size === 0));

    result.push({
      ...first,
      teacherGroup: mergedTeacher || first.teacherGroup,
      room: mergedRoom || first.room,
      examScope: isAllClasses ? 'all_classes' : 'class',
    });
  }

  return result;
}

export function filterEvents(
  events: EventItem[],
  targetClass?: ClassMatchTarget,
): EventItem[] {
  const targetRef = resolveClassTarget(targetClass);
  if (!targetRef) return events;
  return events.filter((ev) => doesClassListInclude(ev.classes, targetRef));
}

/**
 * Smart Battery-Saving Sync Schedule:
 * - Every 30 minutes strictly between 06:00 and 17:00 inclusive (06:00, 06:30, ..., 16:30, 17:00)
 * - PLUS once at 22:00 (10:00 PM)
 * - Silent overnight (22:01–05:59) and evening (17:01–21:59) to save battery!
 */
export function getNextSyncInfo(now: Date = new Date()): SyncWindowInfo {
  const year = now.getFullYear();
  const month = now.getMonth();
  const date = now.getDate();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ms = now.getMilliseconds();

  const totalMinutes = hours * 60 + minutes;
  const isDayWindow =
    totalMinutes >= 6 * 60 &&
    (totalMinutes < 17 * 60 ||
      (totalMinutes === 17 * 60 && seconds === 0 && ms === 0));
  const isEveningSyncMoment =
    totalMinutes === 22 * 60 && seconds === 0 && ms === 0;
  const isWithinActiveWindow = isDayWindow || isEveningSyncMoment;

  let nextSyncDate: Date;
  let isTomorrow = false;

  if (totalMinutes < 6 * 60) {
    nextSyncDate = new Date(year, month, date, 6, 0, 0, 0);
  } else if (totalMinutes < 17 * 60) {
    const nextSlotMinutes = (Math.floor(totalMinutes / 30) + 1) * 30;
    const nextHour = Math.floor(nextSlotMinutes / 60);
    const nextMin = nextSlotMinutes % 60;
    nextSyncDate = new Date(year, month, date, nextHour, nextMin, 0, 0);
  } else if (totalMinutes < 22 * 60) {
    nextSyncDate = new Date(year, month, date, 22, 0, 0, 0);
  } else {
    isTomorrow = true;
    nextSyncDate = new Date(year, month, date + 1, 6, 0, 0, 0);
  }

  const hh = String(nextSyncDate.getHours()).padStart(2, '0');
  const mm = String(nextSyncDate.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm}`;
  const nextSyncTimeLabel = isTomorrow ? `מחר ${timeStr}` : timeStr;
  const msUntilNextSync = Math.max(0, nextSyncDate.getTime() - now.getTime());

  const windowLabelHe = 'כל 30 דקות בין 06:00–17:00 + 22:00';
  const statusLabelHe = isWithinActiveWindow
    ? `סנכרון פעיל • הבא ב-${nextSyncTimeLabel}`
    : `מצב חיסכון בסוללה • הבא ב-${nextSyncTimeLabel}`;

  return {
    nextSyncDate,
    nextSyncIso: nextSyncDate.toISOString(),
    nextSyncTimeLabel,
    msUntilNextSync,
    isWithinActiveWindow,
    windowLabelHe,
    statusLabelHe,
  };
}

export interface BackgroundWindowDecision {
  allowed: boolean;
  isEveningSlot: boolean;
  dateKey: string;
  reason: string;
}

/**
 * Evaluates whether a Service Worker background wake is permitted under the battery-saving
 * policy: 06:00–17:15 (30-min daytime window + 15m OS jitter grace) OR once per evening
 * during 22:00–22:59.
 */
export function shouldRunBackgroundSync(
  now: Date = new Date(),
  lastEveningSyncDate?: string | null,
): BackgroundWindowDecision {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateKey = `${yyyy}-${mm}-${dd}`;
  const totalMinutes = now.getHours() * 60 + now.getMinutes();

  if (totalMinutes >= 6 * 60 && totalMinutes <= 17 * 60 + 15) {
    return {
      allowed: true,
      isEveningSlot: false,
      dateKey,
      reason: 'daytime-window',
    };
  }

  if (totalMinutes >= 22 * 60 && totalMinutes < 23 * 60) {
    if (lastEveningSyncDate === dateKey) {
      return {
        allowed: false,
        isEveningSlot: true,
        dateKey,
        reason: 'evening-already-synced',
      };
    }
    return {
      allowed: true,
      isEveningSlot: true,
      dateKey,
      reason: 'evening-22-slot',
    };
  }

  return {
    allowed: false,
    isEveningSlot: false,
    dateKey,
    reason: 'quiet-hours',
  };
}

/**
 * Returns true if the app just returned from background/sleep and missed a scheduled sync
 * slot (or >= 30 minutes elapsed during active daytime hours).
 */
export function shouldCatchUpOnResume(
  lastSyncedIso: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!lastSyncedIso) return true;
  const lastMs = Date.parse(lastSyncedIso);
  if (!Number.isFinite(lastMs)) return true;
  const elapsedMs = now.getTime() - lastMs;
  if (elapsedMs < 5 * 60 * 1000) return false;

  const decision = shouldRunBackgroundSync(now, null);
  if (decision.allowed && elapsedMs >= 30 * 60 * 1000) {
    return true;
  }

  // Also catch up if we crossed the 22:00 sync boundary while the device slept
  const lastDate = new Date(lastMs);
  const nextAfterLast = getNextSyncInfo(lastDate).nextSyncDate;
  return now.getTime() >= nextAfterLast.getTime();
}

function parseClockToMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null;
  const m = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number.parseInt(m[1], 10);
  const min = Number.parseInt(m[2], 10);
  if (!Number.isFinite(h) || !Number.isFinite(min)) return null;
  return h * 60 + min;
}

/**
 * Computes the live "Now & Next Lesson" status for today's processed DaySchedule.
 * Ignores cancelled blocks so students see accurate active/next lesson & end-of-day times.
 */
export function getLiveLessonState(
  todayDay: DaySchedule | null | undefined,
  now: Date = new Date(),
): LiveLessonState {
  if (!todayDay) {
    return {
      status: 'day_off',
      currentBlock: null,
      nextBlock: null,
      progressPercent: 0,
      minutesRemaining: 0,
      minutesUntilNext: 0,
      dayStartTime: null,
      dayEndTime: null,
      remainingLessonsCount: 0,
    };
  }

  const activeBlocks = todayDay.blocks
    .filter((b) => b.changeType !== 'cancellation')
    .map((b) => ({
      block: b,
      startMin: parseClockToMinutes(b.startTime),
      endMin: parseClockToMinutes(b.endTime),
    }))
    .filter(
      (x): x is { block: ScheduleBlock; startMin: number; endMin: number } =>
        x.startMin !== null && x.endMin !== null && x.endMin > x.startMin,
    )
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (activeBlocks.length === 0) {
    return {
      status: 'day_off',
      currentBlock: null,
      nextBlock: null,
      progressPercent: 0,
      minutesRemaining: 0,
      minutesUntilNext: 0,
      dayStartTime: null,
      dayEndTime: null,
      remainingLessonsCount: 0,
    };
  }

  const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const dayStartTime = activeBlocks[0].block.startTime;
  const latestEndEntry = activeBlocks.reduce((best, cur) =>
    cur.endMin > best.endMin ? cur : best,
  );
  const dayEndTime = latestEndEntry.block.endTime;

  const firstStart = activeBlocks[0].startMin;
  const lastEnd = latestEndEntry.endMin;

  if (nowMin < firstStart) {
    return {
      status: 'before_day',
      currentBlock: null,
      nextBlock: activeBlocks[0].block,
      progressPercent: 0,
      minutesRemaining: 0,
      minutesUntilNext: Math.max(1, Math.ceil(firstStart - nowMin)),
      dayStartTime,
      dayEndTime,
      remainingLessonsCount: activeBlocks.length,
    };
  }

  if (nowMin >= lastEnd) {
    return {
      status: 'after_day',
      currentBlock: null,
      nextBlock: null,
      progressPercent: 100,
      minutesRemaining: 0,
      minutesUntilNext: 0,
      dayStartTime,
      dayEndTime,
      remainingLessonsCount: 0,
    };
  }

  const currentEntry = activeBlocks.find(
    (x) => nowMin >= x.startMin && nowMin < x.endMin,
  );
  if (currentEntry) {
    const duration = Math.max(1, currentEntry.endMin - currentEntry.startMin);
    const elapsed = nowMin - currentEntry.startMin;
    const progressPercent = Math.max(
      0,
      Math.min(100, Math.round((elapsed / duration) * 100)),
    );
    const minutesRemaining = Math.max(1, Math.ceil(currentEntry.endMin - nowMin));
    const upcoming = activeBlocks.filter((x) => x.startMin >= currentEntry.endMin);
    return {
      status: 'in_lesson',
      currentBlock: currentEntry.block,
      nextBlock: upcoming[0]?.block ?? null,
      progressPercent,
      minutesRemaining,
      minutesUntilNext: upcoming[0]
        ? Math.max(0, Math.ceil(upcoming[0].startMin - nowMin))
        : 0,
      dayStartTime,
      dayEndTime,
      remainingLessonsCount: upcoming.length + 1,
    };
  }

  // Between lessons (break)
  const upcoming = activeBlocks.filter((x) => x.startMin > nowMin);
  const nextEntry = upcoming[0] ?? null;
  const prevEnded = activeBlocks
    .filter((x) => x.endMin <= nowMin)
    .sort((a, b) => b.endMin - a.endMin)[0];
  let breakProgress = 0;
  if (prevEnded && nextEntry && nextEntry.startMin > prevEnded.endMin) {
    breakProgress = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          ((nowMin - prevEnded.endMin) / (nextEntry.startMin - prevEnded.endMin)) * 100,
        ),
      ),
    );
  }

  return {
    status: 'break',
    currentBlock: null,
    nextBlock: nextEntry?.block ?? null,
    progressPercent: breakProgress,
    minutesRemaining: 0,
    minutesUntilNext: nextEntry ? Math.max(1, Math.ceil(nextEntry.startMin - nowMin)) : 0,
    dayStartTime,
    dayEndTime,
    remainingLessonsCount: upcoming.length,
  };
}

export function formatHoursRangeHe(startHour: number, endHour: number): string {
  if (startHour === endHour) {
    return `שעה ${startHour}`;
  }
  return `שעות ${startHour}–${endHour}`;
}

export function getDaysUntilIsoDate(
  isoDate: string,
  now: Date = new Date(),
): number {
  const [y, m, d] = isoDate.split('-').map((n) => Number.parseInt(n, 10));
  if (!y || !m || !d) return 0;
  const targetUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
}
