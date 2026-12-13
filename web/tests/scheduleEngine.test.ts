import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ScheduleView } from '../src/client/components/ScheduleView';
import { DetailSheet } from '../src/client/components/DetailSheet';
import {
  detectSubjects,
  doesClassListInclude,
  doesExamMatchClass,
  extractRoomClass,
  filterChanges,
  filterEvents,
  filterExams,
  formatHoursRangeHe,
  getExamClassScope,
  getLiveLessonState,
  getNextSyncInfo,
  parseClassesList,
  parseClassToken,
  parseSubjectMeta,
  processDaySchedule,
  shouldCatchUpOnResume,
  shouldIncludeSubject,
  shouldRunBackgroundSync,
} from '../src/shared/scheduleEngine';
import {
  DEFAULT_BELL_SCHEDULE,
  DEFAULT_SUBJECT_FILTERS,
  type ExamItem,
  type RawDaySchedule,
  type ScheduleBundle,
  type ScheduleChangeItem,
  type SubjectFilterConfig,
} from '../src/shared/types';
import { loadSettings } from '../src/client/lib/storage';
import {
  attachBaselineLessons,
  parseChangesList,
  parseClassOptions,
  parseEventsList,
  parseExamsList,
  parseScheduleTable,
} from '../src/worker/parser';
import { generateExamsIcs, generateWeekScheduleIcs } from '../src/shared/icsExport';

function makeRawDay(cells: RawDaySchedule['cells']): RawDaySchedule {
  return {
    dayIndex: 0,
    dayName: 'יום ראשון',
    dateShort: '15.11',
    dateFull: '15.11.2026',
    isoDate: '2026-11-15',
    holiday: null,
    cells,
  };
}

describe('parseSubjectMeta', () => {
  it('detects unit levels and normalizes spelling variants', () => {
    expect(parseSubjectMeta('אנגלית-4 יח"ל')).toMatchObject({
      baseSubject: 'אנגלית',
      unitLevel: '4',
      isLashonOlim: false,
      isPhysics5: false,
    });
    expect(parseSubjectMeta('מתמטיקה-5 יח"ל')).toMatchObject({
      baseSubject: 'מתמטיקה',
      unitLevel: '5',
    });
    expect(parseSubjectMeta('פיסיקה-5 יח"ל')).toMatchObject({
      baseSubject: 'פיזיקה',
      unitLevel: '5',
      isPhysics5: true,
    });
    expect(parseSubjectMeta('פיזיקה 5 יח"ל')).toMatchObject({
      baseSubject: 'פיזיקה',
      unitLevel: '5',
      isPhysics5: true,
    });
    expect(parseSubjectMeta('לשון עולים')).toMatchObject({
      baseSubject: 'לשון עולים',
      isLashonOlim: true,
    });
    expect(parseSubjectMeta("מבחן בלשון שכבה י' עולים")).toMatchObject({
      baseSubject: 'לשון עולים',
      isLashonOlim: true,
    });
    expect(parseSubjectMeta('פיסיקה - בגרות 1 יח"ל')).toMatchObject({
      baseSubject: 'פיזיקה - בגרות 1 יח"ל',
      isPhysics5: false,
    });
  });
});

describe('Combine consecutive identical subjects', () => {
  it('merges 08:10–08:55 and 08:55–09:40 into a single 08:10–09:40 block', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 1, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
      subject: 'אנגלית-5 יח"ל',
      teacher: 'כהן תום',
      room: '56 יב 4',
    });
    expect(formatHoursRangeHe(processed.blocks[0].startHour, processed.blocks[0].endHour)).toBe('שעות 1–2');
  });

  it('merges parallel consecutive tracks cleanly when unit filter is all', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 1, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 1, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0]).toMatchObject({ startHour: 1, endHour: 2, startTime: '08:10', endTime: '09:40' });
    expect(processed.blocks[1]).toMatchObject({ startHour: 1, endHour: 2, startTime: '08:10', endTime: '09:40' });
  });

  it('always compresses consecutive blocks even if legacy settings pass combineConsecutive: false', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [{ subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [{ subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 2, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: false,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
  });

  it('does not merge a normal lesson with an adjacent cancelled lesson', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [{ subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 1, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול אנגלית-4 יח"ל, פלג הילה',
            hour: 2,
            dayIndex: 0,
            subject: 'אנגלית-4 יח"ל',
            teacher: 'פלג הילה',
          },
        ],
        baselineLessons: [{ subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 }],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0].changeType).toBe('none');
    expect(processed.blocks[1].changeType).toBe('cancellation');
  });
});

describe('In-place replacement (zero duplicate cards)', () => {
  it('replaces a baseline lesson in-place when cancelled even if lesson still appears in cell', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [
          { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול היסטוריה, תמיר עדי',
            hour: 1,
            dayIndex: 0,
            subject: 'היסטוריה',
            teacher: 'תמיר עדי',
          },
        ],
        baselineLessons: [
          { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 0 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'cancellation',
      isReplaced: true,
      subject: 'היסטוריה',
      teacher: 'תמיר עדי',
      originalLesson: {
        subject: 'היסטוריה',
        teacher: 'תמיר עדי',
        room: '40 יב-2',
      },
    });
    expect(processed.hasCancellations).toBe(true);
  });

  it('replaces a lesson in-place for substitution and resolves subject from baseline timetable', () => {
    const rawDay = makeRawDay([
      {
        hour: 4,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 4, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 4, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'substitution',
            rawText: 'פלג הילה <- כהן תום 56 יב 4',
            hour: 4,
            dayIndex: 0,
            originalTeacher: 'פלג הילה',
            substituteTeacher: 'כהן תום',
            teacher: 'פלג הילה',
            room: '56 יב 4',
          },
        ],
        baselineLessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 4, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 4, dayIndex: 0 },
        ],
      },
    ]);

    // When filtering for 5-unit English, the 4-unit substitution is removed cleanly!
    const processed5 = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: {
        ...DEFAULT_SUBJECT_FILTERS,
        unitLevels: { אנגלית: '5' },
      },
    });
    expect(processed5.blocks).toHaveLength(1);
    expect(processed5.blocks[0]).toMatchObject({
      subject: 'אנגלית-5 יח"ל',
      changeType: 'none',
    });

    // When filtering for 4-unit English, only the replaced substitution card is shown (zero duplicates!)
    const processed4 = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: {
        ...DEFAULT_SUBJECT_FILTERS,
        unitLevels: { אנגלית: '4' },
      },
    });
    expect(processed4.blocks).toHaveLength(1);
    expect(processed4.blocks[0]).toMatchObject({
      subject: 'אנגלית-4 יח"ל',
      changeType: 'substitution',
      isReplaced: true,
      substituteTeacher: 'כהן תום',
      originalTeacher: 'פלג הילה',
      room: '56 יב 4',
      originalLesson: {
        subject: 'אנגלית-4 יח"ל',
        teacher: 'פלג הילה',
        room: '40 יב-2',
      },
    });
  });

  it('replaces a lesson in-place when an exam occurs in the same hour', () => {
    const rawDay = makeRawDay([
      {
        hour: 3,
        lessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'משה תמר', room: '40 יב-2', hour: 3, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'exam',
            rawText: 'מבחן ברובוטיקה ובקרים יב1+ יב2, 52 הקבצה יב-1 לקבוצה של משה תמר',
            hour: 3,
            dayIndex: 0,
            title: 'מבחן ברובוטיקה ובקרים יב1+ יב2',
            subject: 'רובוטיקה ובקרים יב1+ יב2',
            teacher: 'משה תמר',
            room: '52 הקבצה יב-1',
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'משה תמר', room: '40 יב-2', hour: 3, dayIndex: 0 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'exam',
      isReplaced: true,
      subject: 'מבחן ברובוטיקה ובקרים יב1+ יב2',
      room: '52 הקבצה יב-1',
      originalLesson: {
        subject: 'רובוטיקה ובקרים',
        teacher: 'משה תמר',
        room: '40 יב-2',
      },
    });
    expect(processed.hasExams).toBe(true);
  });
});

describe('Subject יח"ל, לשון עולים, and פיזיקה 5 יח"ל filters', () => {
  it('removes לשון עולים and פיזיקה 5 יח"ל across schedule, changes, and exams when toggled OFF', () => {
    const filtersOff: SubjectFilterConfig = {
      unitLevels: { מתמטיקה: '5', אנגלית: '4' },
      includeLashonOlim: false,
      includePhysics5: false,
      hiddenSubjects: ['יסודות המשפט'],
    };

    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 1, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 1, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 5,
        lessons: [
          { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '40 יב-2', hour: 5, dayIndex: 0 },
          { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41', hour: 5, dayIndex: 0 },
          { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52', hour: 5, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 7,
        lessons: [
          { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 7, dayIndex: 0 },
          { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52', hour: 7, dayIndex: 0 },
          { subject: 'יסודות המשפט', teacher: 'שגב אופיר', room: '40', hour: 7, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: filtersOff,
    });

    const subjects = processed.blocks.map((b) => b.subject);
    expect(subjects).toEqual(['אנגלית-4 יח"ל', 'מתמטיקה-5 יח"ל']);

    const changes: ScheduleChangeItem[] = [
      {
        id: '1',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 7,
        startTime: '13:40',
        endTime: '14:25',
        type: 'cancellation',
        subject: 'לשון עולים',
        teacher: 'כפיר גיא',
        rawText: 'ביטול לשון עולים',
      },
      {
        id: '2',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 8,
        startTime: '14:25',
        endTime: '15:10',
        type: 'cancellation',
        subject: 'פיסיקה-5 יח"ל',
        teacher: 'תמיר טל',
        rawText: 'ביטול פיסיקה-5 יח"ל',
      },
      {
        id: '3',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 2,
        startTime: '08:55',
        endTime: '09:40',
        type: 'cancellation',
        subject: 'אנגלית-4 יח"ל',
        teacher: 'פלג הילה',
        rawText: 'ביטול אנגלית-4 יח"ל',
      },
    ];
    expect(filterChanges(changes, filtersOff).map((c) => c.id)).toEqual(['3']);

    const exams: ExamItem[] = [
      {
        id: 'e1',
        date: '17.12.2026',
        isoDate: '2026-12-17',
        dayOfWeek: 'יום חמישי',
        title: 'מבחן מתכונת לשון עולים יב',
        subject: 'לשון עולים יב',
        startHour: 1,
        endHour: 5,
        startTime: '08:10',
        endTime: '12:15',
        classes: "יב'- 2",
        teacherGroup: 'כפיר גיא',
        room: null,
        rawText: '',
      },
      {
        id: 'e2',
        date: '20.12.2026',
        isoDate: '2026-12-20',
        dayOfWeek: 'יום ראשון',
        title: 'מבחן בפיזיקה 5 יח"ל שכבה יב',
        subject: 'פיזיקה 5 יח"ל שכבה יב',
        startHour: 3,
        endHour: 5,
        startTime: '09:55',
        endTime: '12:15',
        classes: "יב'- 2",
        teacherGroup: 'תמיר טל',
        room: null,
        rawText: '',
      },
      {
        id: 'e3',
        date: '25.11.2026',
        isoDate: '2026-11-25',
        dayOfWeek: 'יום רביעי',
        title: 'מבחן תרמודינמיקה יב1+ יב2',
        subject: 'תרמודינמיקה יב1+ יב2',
        startHour: 3,
        endHour: 5,
        startTime: '09:55',
        endTime: '12:15',
        classes: "יב'- 2",
        teacherGroup: 'משה תמר',
        room: "20 מע' מחשבים",
        rawText: '',
      },
    ];
    expect(filterExams(exams, filtersOff).map((e) => e.id)).toEqual(['e3']);

    // Turning לשון עולים and פיזיקה 5 יח"ל back ON brings them back
    const filtersOn: SubjectFilterConfig = {
      ...filtersOff,
      includeLashonOlim: true,
      includePhysics5: true,
    };
    expect(shouldIncludeSubject('לשון עולים', filtersOn)).toBe(true);
    expect(shouldIncludeSubject('פיסיקה-5 יח"ל', filtersOn)).toBe(true);
    expect(filterExams(exams, filtersOn).map((e) => e.id)).toEqual(['e1', 'e2', 'e3']);
  });

  it('detectSubjects extracts multi-unit subjects and special track flags', () => {
    const bundle: ScheduleBundle = {
      cls: 24,
      className: "יב' - 2",
      lastUpdated: '18.11.2026, שעה: 15:14',
      fetchedAt: new Date().toISOString(),
      source: 'live',
      bellSchedule: DEFAULT_BELL_SCHEDULE,
      weeks: {
        current: [
          makeRawDay([
            {
              hour: 1,
              lessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40', hour: 1, dayIndex: 0 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56', hour: 1, dayIndex: 0 },
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41', hour: 1, dayIndex: 0 },
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52', hour: 1, dayIndex: 0 },
                { subject: 'אזרחות', teacher: 'הראל גיא', room: '40', hour: 1, dayIndex: 0 },
              ],
              changes: [],
              baselineLessons: [],
            },
          ]),
        ],
        next: [],
      },
      changes: [],
      exams: [],
      events: [],
      messages: [],
    };

    const detected = detectSubjects(bundle);
    expect(detected.hasLashonOlim).toBe(true);
    expect(detected.hasPhysics5).toBe(true);
    expect(detected.multiUnitSubjects.map((s) => s.baseSubject)).toEqual(['אנגלית']);
    expect(detected.multiUnitSubjects[0].unitLevels).toEqual(['4', '5']);
    expect(detected.otherSubjects.map((s) => s.baseSubject)).toEqual(['אזרחות']);
  });
});

describe('Battery-saving sync schedule (getNextSyncInfo)', () => {
  it('syncs every 30 minutes between 06:00 and 17:00 inclusive', () => {
    const t1 = new Date(2026, 10, 18, 6, 0, 0, 0);
    const r1 = getNextSyncInfo(t1);
    expect(r1.isWithinActiveWindow).toBe(true);
    expect(r1.nextSyncTimeLabel).toBe('06:30');
    expect(r1.msUntilNextSync).toBe(30 * 60 * 1000);

    const t2 = new Date(2026, 10, 18, 8, 12, 0, 0);
    const r2 = getNextSyncInfo(t2);
    expect(r2.isWithinActiveWindow).toBe(true);
    expect(r2.nextSyncTimeLabel).toBe('08:30');
    expect(r2.msUntilNextSync).toBe(18 * 60 * 1000);

    const t3 = new Date(2026, 10, 18, 16, 45, 0, 0);
    const r3 = getNextSyncInfo(t3);
    expect(r3.isWithinActiveWindow).toBe(true);
    expect(r3.nextSyncTimeLabel).toBe('17:00');
  });

  it('sleeps from 17:00 until 22:00, then sleeps until 06:00 next morning', () => {
    const t1700 = new Date(2026, 10, 18, 17, 0, 0, 0);
    const r1700 = getNextSyncInfo(t1700);
    expect(r1700.isWithinActiveWindow).toBe(true);
    expect(r1700.nextSyncTimeLabel).toBe('22:00');

    const t1701 = new Date(2026, 10, 18, 17, 1, 0, 0);
    const r1701 = getNextSyncInfo(t1701);
    expect(r1701.isWithinActiveWindow).toBe(false);
    expect(r1701.nextSyncTimeLabel).toBe('22:00');

    const t2200 = new Date(2026, 10, 18, 22, 0, 0, 0);
    const r2200 = getNextSyncInfo(t2200);
    expect(r2200.isWithinActiveWindow).toBe(true);
    expect(r2200.nextSyncTimeLabel).toBe('מחר 06:00');
    expect(r2200.nextSyncDate.getDate()).toBe(19);
    expect(r2200.nextSyncDate.getHours()).toBe(6);

    const t2330 = new Date(2026, 10, 18, 23, 30, 0, 0);
    const r2330 = getNextSyncInfo(t2330);
    expect(r2330.isWithinActiveWindow).toBe(false);
    expect(r2330.nextSyncTimeLabel).toBe('מחר 06:00');

    const t0415 = new Date(2026, 10, 19, 4, 15, 0, 0);
    const r0415 = getNextSyncInfo(t0415);
    expect(r0415.isWithinActiveWindow).toBe(false);
    expect(r0415.nextSyncTimeLabel).toBe('06:00');
    expect(r0415.nextSyncDate.getDate()).toBe(19);
  });
});

describe('Shahaf HTML parser', () => {
  it('parses schedule grid, HTML entities, changes, exams, and events', () => {
    const sampleGridHtml = `
      <select name="cls">
        <option value="24" selected="selected">&#x5D9;&#x5D1;&#x27;- 2</option>
      </select>
      <table class="TTTable" dir="rtl">
        <tr>
          <td class="CName"></td>
          <td class="CTitle" data-day="0">יום ראשון 15.11</td>
          <td class="CTitle" data-day="1"><span>יום שני 16.11</span> <span class="Holiday">יום הזיכרון</span></td>
        </tr>
        <tr>
          <td class="CName"><b>1<br/><span class="hour-time">08:10</span><br/><span class="hour-time">08:55</span></b></td>
          <td class="TTCell" data-day="0">
            <div class="TTLesson"><b>אנגלית-4 יח&quot;ל</b>&nbsp;&nbsp;(40 יב-2)<br/>פלג הילה</div>
          </td>
          <td class="TTCell" data-day="1">
            <div class="TTChange TableFreeChange">ביטול היסטוריה, תמיר עדי</div>
            <div class="TTChange TableFillChange">עוז יעל &lt;- פלג תמר 06 מע&#39; רובוטיקה </div>
          </td>
        </tr>
      </table>
      <div class="UpdateDate">מעודכן ל: 18.11.2026, שעה: 15:14</div>
    `;

    const classes = parseClassOptions(sampleGridHtml);
    expect(classes).toHaveLength(1);
    expect(classes[0]).toMatchObject({ cls: 24, displayName: "יב' - 2" });

    const parsed = parseScheduleTable(sampleGridHtml);
    expect(parsed.lastUpdated).toBe('18.11.2026, שעה: 15:14');
    expect(parsed.days).toHaveLength(2);
    expect(parsed.days[1].holiday).toBe('יום הזיכרון');
    expect(parsed.days[0].cells[0].lessons[0]).toMatchObject({
      subject: 'אנגלית-4 יח"ל',
      room: '40 יב-2',
      teacher: 'פלג הילה',
    });
    expect(parsed.days[1].cells[0].changes[0]).toMatchObject({
      type: 'cancellation',
      subject: 'היסטוריה',
      teacher: 'תמיר עדי',
    });
    expect(parsed.days[1].cells[0].changes[1]).toMatchObject({
      type: 'substitution',
      originalTeacher: 'עוז יעל',
      substituteTeacher: 'פלג תמר',
      room: "06 מע' רובוטיקה",
    });

    const withBase = attachBaselineLessons(parsed.days, parsed.days);
    expect(withBase[0].cells[0].baselineLessons).toHaveLength(1);

    const changesHtml = `
      <ul class="tt-changes-list">
        <li class="ChangesInfo">15.11.2026,  שיעור 1, פלג הילה, ביטול שעור</li>
        <li class="ChangesInfo">16.11.2026,  שיעור 1, עוז יעל,  מילוי מקום פלג תמר, חדר: 06 מע&#39; רובוטיקה</li>
      </ul>
    `;
    const changes = parseChangesList(changesHtml, DEFAULT_BELL_SCHEDULE, withBase);
    expect(changes).toHaveLength(2);
    expect(changes[0]).toMatchObject({
      type: 'cancellation',
      subject: 'אנגלית-4 יח"ל',
      startTime: '08:10',
      endTime: '08:55',
    });
    expect(changes[1]).toMatchObject({
      type: 'substitution',
      substituteTeacher: 'פלג תמר',
      room: "06 מע' רובוטיקה",
    });

    const examsHtml = `
      <ul class="tt-changes-list">
        <li class="ChangesInfo">23.11.2026, <b>מבחן DR1 פרויקטים</b> משיעור 1 עד שיעור 5 לכיתות: יב&#39;- 2 בקבוצה של משה תמר, חדר: 05 מע&#39; פנאו&#39; ואטומציה</li>
        <li class="ChangesInfo">01.12.2026, <b>מבחן ברובוטיקה שכבה ט&#39;</b> שיעור 3 לכיתות: ט&#39;-1 בקבוצה של פלג תמר</li>
      </ul>
    `;
    const exams = parseExamsList(examsHtml, DEFAULT_BELL_SCHEDULE);
    expect(exams).toHaveLength(2);
    expect(exams[0]).toMatchObject({
      date: '23.11.2026',
      isoDate: '2026-11-23',
      title: 'מבחן DR1 פרויקטים',
      startHour: 1,
      endHour: 5,
      startTime: '08:10',
      endTime: '12:15',
      teacherGroup: 'משה תמר',
      room: "05 מע' פנאו' ואטומציה",
    });
    expect(exams[1]).toMatchObject({
      startHour: 3,
      endHour: 3,
      startTime: '09:55',
      endTime: '10:40',
    });

    const eventsHtml = `
      <ul class="tt-changes-list">
        <li class="ChangesInfo">29.11.2026, <b>הרצאה פצועי צהל- שכבת יא+יב</b> משיעור 3 עד שיעור 4 לכיתות: יא&#39;- 1...יב&#39;- 5</li>
      </ul>
    `;
    const events = parseEventsList(eventsHtml, DEFAULT_BELL_SCHEDULE);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      title: 'הרצאה פצועי צהל- שכבת יא+יב',
      startTime: '09:55',
      endTime: '11:25',
    });
  });
});

describe('Real-world catalog edge cases (docs/subjects_catalog.md)', () => {
  it('filters exams without יח"ל in title via teacher-to-subject map (מתמטיקה, פיזיקה 5 יח"ל, לשון עולים)', () => {
    const bundle: ScheduleBundle = {
      cls: 24,
      className: "יב' - 2",
      lastUpdated: '27.11.2026, שעה: 12:00',
      fetchedAt: new Date().toISOString(),
      source: 'live',
      bellSchedule: DEFAULT_BELL_SCHEDULE,
      weeks: {
        current: [
          makeRawDay([
            {
              hour: 5,
              lessons: [
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52', hour: 5, dayIndex: 0 },
                { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41', hour: 5, dayIndex: 0 },
                { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '40', hour: 5, dayIndex: 0 },
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41', hour: 5, dayIndex: 0 },
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52', hour: 5, dayIndex: 0 },
              ],
              changes: [],
              baselineLessons: [],
            },
          ]),
        ],
        next: [],
      },
      changes: [],
      exams: [
        {
          id: 'math-5',
          date: '22.12.2026',
          isoDate: '2026-12-22',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן במתמטיקה שכבה יב',
          subject: 'מתמטיקה שכבה יב',
          startHour: 1,
          endHour: 3,
          startTime: '08:10',
          endTime: '10:40',
          classes: "יב'- 2",
          teacherGroup: 'שגב הילה',
          room: '52',
          rawText: '',
        },
        {
          id: 'math-4',
          date: '22.12.2026',
          isoDate: '2026-12-22',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן במתמטיקה שכבה יב',
          subject: 'מתמטיקה שכבה יב',
          startHour: 1,
          endHour: 3,
          startTime: '08:10',
          endTime: '10:40',
          classes: "יב'- 2",
          teacherGroup: 'משה יעל',
          room: '41',
          rawText: '',
        },
        {
          id: 'phys-5',
          date: '24.12.2026',
          isoDate: '2026-12-24',
          dayOfWeek: 'יום חמישי',
          title: 'מבחן בפיזיקה שכבה יב',
          subject: 'פיזיקה שכבה יב',
          startHour: 3,
          endHour: 5,
          startTime: '09:55',
          endTime: '12:15',
          classes: "יב'- 2",
          teacherGroup: 'תמיר טל',
          room: '41',
          rawText: '',
        },
        {
          id: 'olim-word-order',
          date: '28.12.2026',
          isoDate: '2026-12-28',
          dayOfWeek: 'יום שני',
          title: "מבחן בלשון שכבה י' עולים",
          subject: "לשון שכבה י' עולים",
          startHour: 1,
          endHour: 3,
          startTime: '08:10',
          endTime: '10:40',
          classes: "י'- 1",
          teacherGroup: 'כפיר גיא',
          room: null,
          rawText: '',
        },
      ],
      events: [],
      messages: [],
    };

    const filtered = filterExams(
      bundle.exams,
      {
        unitLevels: { מתמטיקה: '5' },
        includeLashonOlim: false,
        includePhysics5: false,
        hiddenSubjects: [],
      },
      bundle,
    );

    expect(filtered.map((e) => e.id)).toEqual(['math-5']);
  });

  it('keeps פיסיקה - בגרות 1 יח"ל visible in grade י when פיזיקה 5 יח"ל is OFF', () => {
    const filters: SubjectFilterConfig = {
      unitLevels: {},
      includeLashonOlim: false,
      includePhysics5: false,
      hiddenSubjects: [],
    };
    expect(shouldIncludeSubject('פיסיקה - בגרות 1 יח"ל', filters)).toBe(true);
    expect(shouldIncludeSubject('פיסיקה-5 יח"ל', filters)).toBe(false);
  });

  it('replaces ALL lessons in cell when TableEventChange occurs and deduplicates same-teacher TableExamChange', () => {
    const rawDay = makeRawDay([
      {
        hour: 3,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40', hour: 3, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56', hour: 3, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'event',
            rawText: 'הרצאה פצועי צהל- שכבת יא+יב',
            hour: 3,
            dayIndex: 0,
            title: 'הרצאה פצועי צהל- שכבת יא+יב',
            subject: 'הרצאה פצועי צהל- שכבת יא+יב',
          },
        ],
        baselineLessons: [],
      },
      {
        hour: 5,
        lessons: [
          { subject: "אוירו' וחלל", teacher: 'משה תמר', room: '40 יב-2', hour: 5, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'exam',
            rawText: "מבחן DR1 פרויקטים, 05 מע' פנאו' ואטומציה לקבוצה של משה תמר",
            hour: 5,
            dayIndex: 0,
            title: 'מבחן DR1 פרויקטים',
            subject: 'DR1 פרויקטים',
            teacher: 'משה תמר',
            room: "05 מע' פנאו' ואטומציה",
          },
        ],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0].changeType).toBe('event');
    expect(processed.blocks[1].changeType).toBe('exam');
    expect(processed.blocks[1].originalLesson?.subject).toBe("אוירו' וחלל");
  });
});

describe('Bug 1 regression: strict class filtering for upcoming exams', () => {
  it('parses Hebrew class labels, comma lists, and ... ranges accurately', () => {
    expect(parseClassToken("יב'- 2")).toEqual({ grade: 'יב', classNumber: 2 });
    expect(parseClassToken("יב' - 2")).toEqual({ grade: 'יב', classNumber: 2 });
    expect(parseClassToken('יב-2')).toEqual({ grade: 'יב', classNumber: 2 });
    expect(parseClassToken('יב2')).toEqual({ grade: 'יב', classNumber: 2 });
    expect(parseClassToken('י-6')).toEqual({ grade: 'י', classNumber: 6 });

    const range = parseClassesList("יב'- 2...יב'- 4, יב'- 6");
    expect(Array.from(range).sort()).toEqual(['יב-2', 'יב-3', 'יב-4', 'יב-6']);
    expect(doesClassListInclude("יב'- 2...יב'- 4, יב'- 6", "יב' - 2")).toBe(true);
    expect(doesClassListInclude("יב'- 2...יב'- 4, יב'- 6", "יב' - 5")).toBe(false);
    expect(doesClassListInclude("יב'- 2...יב'- 4, יב'- 6", "יב' - 1")).toBe(false);

    expect(doesClassListInclude("י-6, י'-2...י'-5", "י' - 3")).toBe(true);
    expect(doesClassListInclude("י-6, י'-2...י'-5", "י' - 6")).toBe(true);
    expect(doesClassListInclude("י-6, י'-2...י'-5", "י' - 1")).toBe(false);

    // Cross-grade range (e.g. events)
    expect(doesClassListInclude("יא'- 1...יב'- 5", "יא' - 4")).toBe(true);
    expect(doesClassListInclude("יא'- 1...יב'- 5", "יב' - 2")).toBe(true);
    expect(doesClassListInclude("יא'- 1...יב'- 5", "יב' - 6")).toBe(false);
    expect(doesClassListInclude("יא'- 1...יב'- 5", "ט' - 1")).toBe(false);
  });

  it('strictly excludes exams belonging to other classes by לכיתות:, title classes, grade, or teacherGroup', () => {
    const bundleCls24: ScheduleBundle = {
      cls: 24,
      className: "יב' - 2",
      lastUpdated: '27.11.2026, שעה: 12:00',
      fetchedAt: new Date().toISOString(),
      source: 'live',
      bellSchedule: DEFAULT_BELL_SCHEDULE,
      weeks: {
        current: [
          makeRawDay([
            {
              hour: 5,
              lessons: [
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 5, dayIndex: 0 },
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 5, dayIndex: 0 },
                { subject: "אוירו' וחלל", teacher: 'משה תמר', room: '40 יב-2', hour: 5, dayIndex: 0 },
              ],
              changes: [],
              baselineLessons: [],
            },
          ]),
        ],
        next: [],
      },
      changes: [],
      exams: [
        // Valid: exact class יב'-2 (even though title mentions יב1+יב2)
        {
          id: 'valid-aero',
          date: '15.12.2026',
          isoDate: '2026-12-15',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן באוירודינמיקה יב1+יב2',
          subject: 'אוירודינמיקה יב1+יב2',
          startHour: 3,
          endHour: 4,
          startTime: '09:55',
          endTime: '11:25',
          classes: "יב'- 2",
          teacherGroup: 'משה תמר',
          room: '40 יב-2',
          rawText: '',
        },
        // Valid: range includes יב'-2 AND teacher teaches יב'-2 (room happens to be in another homeroom!)
        {
          id: 'valid-math5',
          date: '22.12.2026',
          isoDate: '2026-12-22',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן במתמטיקה שכבה יב',
          subject: 'מתמטיקה שכבה יב',
          startHour: 5,
          endHour: 6,
          startTime: '11:30',
          endTime: '13:00',
          classes: "יב'- 2...יב'- 6",
          teacherGroup: 'שגב הילה',
          room: '52 הקבצה יב-1',
          rawText: '',
        },
        // INVALID: לכיתות: is יב'-3...יב'-6 (does NOT include יב'-2!)
        {
          id: 'other-range',
          date: '05.01.2027',
          isoDate: '2027-01-05',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן באנגלית שכבה יב',
          subject: 'אנגלית שכבה יב',
          startHour: 1,
          endHour: 2,
          startTime: '08:10',
          endTime: '09:40',
          classes: "יב'- 3...יב'- 6",
          teacherGroup: 'כפיר עדי',
          room: '55 יב-3',
          rawText: '',
        },
        // INVALID: different class יב'-1
        {
          id: 'other-cls-23',
          date: '13.12.2026',
          isoDate: '2026-12-13',
          dayOfWeek: 'יום ראשון',
          title: 'מבחן בהסטוריה שכבה יב',
          subject: 'הסטוריה שכבה יב',
          startHour: 3,
          endHour: 4,
          startTime: '09:55',
          endTime: '11:25',
          classes: "יב'- 1",
          teacherGroup: 'הראל גיא',
          room: '53 יב-1',
          rawText: '',
        },
        // INVALID: title explicitly targets יב3+יב4 even if classes says יב'-2
        {
          id: 'other-title-classes',
          date: '30.12.2026',
          isoDate: '2026-12-30',
          dayOfWeek: 'יום רביעי',
          title: 'מבחן בפרויקטים יב3+ יב4',
          subject: 'פרויקטים יב3+ יב4',
          startHour: 3,
          endHour: 4,
          startTime: '09:55',
          endTime: '11:25',
          classes: "יב'- 2",
          teacherGroup: 'יצחק אורי',
          room: null,
          rawText: '',
        },
        // INVALID: different grade in title (שכבה ט')
        {
          id: 'other-grade',
          date: '03.12.2026',
          isoDate: '2026-12-03',
          dayOfWeek: 'יום חמישי',
          title: "מבחן ברובוטיקה שכבה ט'",
          subject: "רובוטיקה שכבה ט'",
          startHour: 3,
          endHour: 3,
          startTime: '09:55',
          endTime: '10:40',
          classes: "ט'-1",
          teacherGroup: 'פלג תמר',
          room: null,
          rawText: '',
        },
        // INVALID: multi-class range includes יב'-2, but teacher does NOT teach יב'-2 at all
        {
          id: 'other-teacher-in-range',
          date: '22.12.2026',
          isoDate: '2026-12-22',
          dayOfWeek: 'יום שלישי',
          title: 'מבחן במתמטיקה שכבה יב',
          subject: 'מתמטיקה שכבה יב',
          startHour: 5,
          endHour: 6,
          startTime: '11:30',
          endTime: '13:00',
          classes: "יב'- 2...יב'- 6",
          teacherGroup: 'מורה שלא מלמד את הכיתה',
          room: '99',
          rawText: '',
        },
      ],
      events: [
        {
          id: 'ev-valid',
          date: '29.11.2026',
          isoDate: '2026-11-29',
          dayOfWeek: 'יום ראשון',
          title: 'הרצאה שכבת יא+יב',
          startHour: 3,
          endHour: 4,
          startTime: '09:55',
          endTime: '11:25',
          classes: "יא'- 1...יא'- 5, יב'- 1...יב'- 5",
          room: null,
          rawText: '',
        },
        {
          id: 'ev-other-grade',
          date: '29.11.2026',
          isoDate: '2026-11-29',
          dayOfWeek: 'יום ראשון',
          title: 'הרצאה שכבת ט+י',
          startHour: 5,
          endHour: 6,
          startTime: '11:30',
          endTime: '13:00',
          classes: "ט'-1...ט'-5, י'-1...י'-5",
          room: null,
          rawText: '',
        },
      ],
      messages: [],
    };

    const filtered = filterExams(bundleCls24.exams, DEFAULT_SUBJECT_FILTERS, bundleCls24);
    expect(filtered.map((e) => e.id)).toEqual(['valid-aero', 'valid-math5']);

    // Also verify seed-like exam with title "יב1+ יב2" is rejected when user picked ט' - 1
    expect(
      doesExamMatchClass(
        {
          classes: "ט' - 1",
          title: 'מבחן תרמודינמיקה יב1+ יב2 כולל תוספת זמן',
          teacherGroup: 'משה תמר',
        },
        { grade: 'ט', classNumber: 1 },
      ),
    ).toBe(false);

    // Events are also strictly filtered by class
    expect(filterEvents(bundleCls24.events, "יב' - 2").map((e) => e.id)).toEqual(['ev-valid']);
  });

  it('parseExamsList auto-detects selected class from Shahaf HTML and excludes other classes exams', () => {
    const htmlWithMixedExams = `
      <select name="cls">
        <option value="23">&#x5D9;&#x5D1;&#x27;- 1</option>
        <option value="24" selected="selected">&#x5D9;&#x5D1;&#x27;- 2</option>
        <option value="25">&#x5D9;&#x5D1;&#x27;- 3</option>
      </select>
      <ul class="tt-changes-list">
        <li class="ChangesInfo">13.12.2026, <b>מבחן בהסטוריה שכבה יב</b> משיעור 3 עד שיעור 4 לכיתות: יב&#39;- 2 בקבוצה של תמיר עדי, חדר: 06 מע&#39; רובוטיקה</li>
        <li class="ChangesInfo">13.12.2026, <b>מבחן בהסטוריה שכבה יב</b> משיעור 3 עד שיעור 4 לכיתות: יב&#39;- 1 בקבוצה של הראל גיא, חדר: 53 יב-1</li>
        <li class="ChangesInfo">05.01.2027, <b>מבחן באנגלית שכבה יב</b> משיעור 1 עד שיעור 2 לכיתות: יב&#39;- 3...יב&#39;- 6 בקבוצה של כפיר עדי, חדר: 55 יב-3</li>
        <li class="ChangesInfo">03.01.2027, <b>מבחן בפיזיקה שכבה יב</b> משיעור 1 עד שיעור 2 לכיתות: יב&#39;- 2...יב&#39;- 4, יב&#39;- 6 בקבוצה של תמיר טל, חדר: 41-יב 6</li>
      </ul>
    `;

    const parsed = parseExamsList(htmlWithMixedExams, DEFAULT_BELL_SCHEDULE);
    expect(parsed).toHaveLength(2);
    expect(parsed.map((e) => e.title)).toEqual([
      'מבחן בהסטוריה שכבה יב',
      'מבחן בפיזיקה שכבה יב',
    ]);
  });

  it('filters out in-grid TableExamChange whose title targets another class', () => {
    const rawDay = makeRawDay([
      {
        hour: 3,
        lessons: [],
        changes: [
          {
            type: 'exam',
            rawText: 'מבחן בפרויקטים יב3+ יב4 לקבוצה של יצחק אורי',
            hour: 3,
            dayIndex: 0,
            title: 'מבחן בפרויקטים יב3+ יב4',
            subject: 'פרויקטים יב3+ יב4',
            teacher: 'יצחק אורי',
          },
          {
            type: 'exam',
            rawText: 'מבחן בתרמודינמיקה יב1+ יב2 לקבוצה של משה תמר',
            hour: 3,
            dayIndex: 0,
            title: 'מבחן בתרמודינמיקה יב1+ יב2',
            subject: 'תרמודינמיקה יב1+ יב2',
            teacher: 'משה תמר',
          },
        ],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(
      rawDay,
      DEFAULT_BELL_SCHEDULE,
      {
        combineConsecutive: true,
        showZeroHour: false,
        subjectFilters: DEFAULT_SUBJECT_FILTERS,
      },
      undefined,
      { grade: 'יב', classNumber: 2 },
    );

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0].subject).toBe('מבחן בתרמודינמיקה יב1+ יב2');
  });

  it('handles gershayim inside two-letter grade class references in exam titles (e.g. י"ב 3, י"א 2)', () => {
    expect(
      doesExamMatchClass(
        { classes: "יב'- 2", title: 'מבחן בפרויקטים י"ב 3 + י"ב 4', teacherGroup: null },
        { grade: 'יב', classNumber: 2 },
      ),
    ).toBe(false);
    expect(
      doesExamMatchClass(
        { classes: "יב'- 3", title: 'מבחן בפרויקטים י"ב 3 + י"ב 4', teacherGroup: null },
        { grade: 'יב', classNumber: 3 },
      ),
    ).toBe(true);
    expect(
      doesExamMatchClass(
        { classes: "יא'- 1", title: 'מבחן במעבדה י"א 2', teacherGroup: null },
        { grade: 'יא', classNumber: 1 },
      ),
    ).toBe(false);
  });
});

describe('Bug 2 regression: compressing consecutive and parallel identical subjects', () => {
  it('merges consecutive TableEventChange periods even when baseline lessons had different teachers/rooms', () => {
    const rawDay = makeRawDay([
      {
        hour: 3,
        lessons: [],
        changes: [
          {
            type: 'event',
            rawText: 'הרצאה פצועי צהל- שכבת יא+יב',
            hour: 3,
            dayIndex: 0,
            title: 'הרצאה פצועי צהל- שכבת יא+יב',
            subject: 'הרצאה פצועי צהל- שכבת יא+יב',
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'משה תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 0 },
        ],
      },
      {
        hour: 4,
        lessons: [],
        changes: [
          {
            type: 'event',
            rawText: 'הרצאה פצועי צהל- שכבת יא+יב',
            hour: 4,
            dayIndex: 0,
            title: 'הרצאה פצועי צהל- שכבת יא+יב',
            subject: 'הרצאה פצועי צהל- שכבת יא+יב',
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'תמיר יעל', room: '40 יב-2', hour: 4, dayIndex: 0 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'event',
      subject: 'הרצאה פצועי צהל- שכבת יא+יב',
      startHour: 3,
      endHour: 4,
      startTime: '09:55',
      endTime: '11:25',
      periodCount: 2,
    });
  });

  it('merges consecutive identical subjects even when room is omitted or differs, and across 4 consecutive periods', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [{ subject: 'אוירו\' וחלל', teacher: 'משה תמר', room: '40 יב-2', hour: 1, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [{ subject: 'אוירו\' וחלל', teacher: 'משה תמר', room: '', hour: 2, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 7,
        lessons: [{ subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 7, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 8,
        lessons: [{ subject: 'פיזיקה 5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 8, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 9,
        lessons: [{ subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '', hour: 9, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 10,
        lessons: [{ subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 10, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0]).toMatchObject({
      subject: "אוירו' וחלל",
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
      room: '40 יב-2',
    });
    expect(processed.blocks[1]).toMatchObject({
      startHour: 7,
      endHour: 10,
      startTime: '13:40',
      endTime: '16:45',
      periodCount: 4,
      room: '41-יב 6',
    });
  });

  it('compresses parallel multi-instructor groups of the same subject across consecutive hours into ONE block (cls=24 Day 1)', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'שלום נועה', room: "20 מע' מחשבים", hour: 1, dayIndex: 1 },
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'משה תמר', room: "06 מע' רובוטיקה", hour: 1, dayIndex: 1 },
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'פלג תמר', room: "22 מע' מחשבים", hour: 1, dayIndex: 1 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'משה תמר', room: "06 מע' רובוטיקה", hour: 2, dayIndex: 1 },
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'שלום נועה', room: "20 מע' מחשבים", hour: 2, dayIndex: 1 },
          { subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)', teacher: 'פלג תמר', room: "22 מע' מחשבים", hour: 2, dayIndex: 1 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 3,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 1 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 4,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 4, dayIndex: 1 },
        ],
        changes: [],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0]).toMatchObject({
      subject: 'מבוא לתכן הנדסי בתעופה (פרויקטים)',
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
    expect(processed.blocks[1]).toMatchObject({
      subject: 'מעבדת רובוטיקה ובקרים',
      startHour: 3,
      endHour: 4,
      startTime: '09:55',
      endTime: '11:25',
      periodCount: 2,
      room: "06 מע' רובוטיקה",
    });
  });

  it('merges consecutive identical cancellations, substitutions, and exams into one block each', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול מתמטיקה-3 יח"ל, שלום תמר',
            hour: 1,
            dayIndex: 0,
            subject: 'מתמטיקה-3 יח"ל',
            teacher: 'שלום תמר',
          },
        ],
        baselineLessons: [
          { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '54 - יב5', hour: 1, dayIndex: 0 },
        ],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול מתמטיקה-3 יח"ל, שלום תמר',
            hour: 2,
            dayIndex: 0,
            subject: 'מתמטיקה-3 יח"ל',
            teacher: 'שלום תמר',
          },
        ],
        baselineLessons: [
          { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '', hour: 2, dayIndex: 0 },
        ],
      },
      {
        hour: 3,
        lessons: [],
        changes: [
          {
            type: 'substitution',
            rawText: 'ברק מיכל <- תמיר יעל 06 מע\' רובוטיקה',
            hour: 3,
            dayIndex: 0,
            originalTeacher: 'ברק מיכל',
            substituteTeacher: 'תמיר יעל',
            teacher: 'ברק מיכל',
            room: "06 מע' רובוטיקה",
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'ברק מיכל', room: '40 יב-2', hour: 3, dayIndex: 0 },
        ],
      },
      {
        hour: 4,
        lessons: [],
        changes: [
          {
            type: 'substitution',
            rawText: 'ברק מיכל <- תמיר יעל',
            hour: 4,
            dayIndex: 0,
            originalTeacher: 'ברק מיכל',
            substituteTeacher: 'תמיר יעל',
            teacher: 'ברק מיכל',
            room: '',
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'ברק מיכל', room: '40 יב-2', hour: 4, dayIndex: 0 },
        ],
      },
      {
        hour: 5,
        lessons: [],
        changes: [
          {
            type: 'exam',
            rawText: "מבחן תרמודינמיקה יב1+ יב2, 20 מע' מחשבים לקבוצה של משה תמר",
            hour: 5,
            dayIndex: 0,
            title: 'מבחן תרמודינמיקה יב1+ יב2',
            subject: 'תרמודינמיקה יב1+ יב2',
            teacher: 'משה תמר',
            room: "20 מע' מחשבים",
          },
        ],
        baselineLessons: [],
      },
      {
        hour: 6,
        lessons: [],
        changes: [
          {
            type: 'exam',
            rawText: "מבחן תרמודינמיקה יב1+ יב2, 20 מע' מחשבים לקבוצה של משה תמר",
            hour: 6,
            dayIndex: 0,
            title: 'מבחן תרמודינמיקה יב1+ יב2',
            subject: 'תרמודינמיקה יב1+ יב2',
            teacher: 'משה תמר',
            room: "20 מע' מחשבים",
          },
        ],
        baselineLessons: [],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(3);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'cancellation',
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
    expect(processed.blocks[1]).toMatchObject({
      changeType: 'substitution',
      startHour: 3,
      endHour: 4,
      startTime: '09:55',
      endTime: '11:25',
      periodCount: 2,
    });
    expect(processed.blocks[2]).toMatchObject({
      changeType: 'exam',
      startHour: 5,
      endHour: 6,
      startTime: '11:30',
      endTime: '13:00',
      periodCount: 2,
    });

    // Consecutive changes in the flat Changes tab also merge cleanly
    const flatChanges: ScheduleChangeItem[] = [
      {
        id: 'c1',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 5,
        startTime: '11:30',
        endTime: '12:15',
        type: 'cancellation',
        subject: 'מתמטיקה-3 יח"ל',
        teacher: 'שלום תמר',
        rawText: '18.11.2026, שיעור 5, שלום תמר, ביטול שעור',
      },
      {
        id: 'c2',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 6,
        startTime: '12:15',
        endTime: '13:00',
        type: 'cancellation',
        subject: 'מתמטיקה-3 יח"ל',
        teacher: 'שלום תמר',
        rawText: '18.11.2026, שיעור 6, שלום תמר, ביטול שעור',
      },
    ];
    const mergedFlat = filterChanges(flatChanges, DEFAULT_SUBJECT_FILTERS, true);
    expect(mergedFlat).toHaveLength(1);
    expect(mergedFlat[0]).toMatchObject({
      hour: 5,
      endHour: 6,
      startTime: '11:30',
      endTime: '13:00',
    });
  });

  it('keeps parallel in-grid exams with different יח"ל levels separate while still merging each track across consecutive hours (cls=16)', () => {
    const baselineEnglish = [
      { subject: 'אנגלית-4 יח"ל', teacher: 'כפיר עדי', room: '49 יא-1', hour: 1, dayIndex: 1 },
      { subject: 'אנגלית-3 יח"ל', teacher: 'כהן אורי', room: '50 הקבצה יא-1', hour: 1, dayIndex: 1 },
    ];
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'exam',
            rawText: 'מבחן באנגלית שכבה יא, 49 יא-1 לקבוצה של כפיר עדי',
            hour: 1,
            dayIndex: 1,
            title: 'מבחן באנגלית שכבה יא',
            subject: 'אנגלית שכבה יא',
            teacher: 'כפיר עדי',
            room: '49 יא-1',
          },
          {
            type: 'exam',
            rawText: 'מבחן באנגלית שכבה יא, 50 הקבצה יא-1 לקבוצה של כהן אורי',
            hour: 1,
            dayIndex: 1,
            title: 'מבחן באנגלית שכבה יא',
            subject: 'אנגלית שכבה יא',
            teacher: 'כהן אורי',
            room: '50 הקבצה יא-1',
          },
        ],
        baselineLessons: baselineEnglish,
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'exam',
            rawText: 'מבחן באנגלית שכבה יא, 49 יא-1 לקבוצה של כפיר עדי',
            hour: 2,
            dayIndex: 1,
            title: 'מבחן באנגלית שכבה יא',
            subject: 'אנגלית שכבה יא',
            teacher: 'כפיר עדי',
            room: '49 יא-1',
          },
          {
            type: 'exam',
            rawText: 'מבחן באנגלית שכבה יא, 50 הקבצה יא-1 לקבוצה של כהן אורי',
            hour: 2,
            dayIndex: 1,
            title: 'מבחן באנגלית שכבה יא',
            subject: 'אנגלית שכבה יא',
            teacher: 'כהן אורי',
            room: '50 הקבצה יא-1',
          },
        ],
        baselineLessons: baselineEnglish.map((l) => ({ ...l, hour: 2 })),
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      combineConsecutive: true,
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'exam',
      unitLevel: '4',
      teacher: 'כפיר עדי',
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
    expect(processed.blocks[1]).toMatchObject({
      changeType: 'exam',
      unitLevel: '3',
      teacher: 'כהן אורי',
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
  });

  it('drops other classes homeroom rows on multi-room exams and marks unscoped/grade-wide exams as לכל הכיתות', () => {
    expect(extractRoomClass('40 יב-2')).toMatchObject({ classRef: { grade: 'יב', classNumber: 2 }, isHakbatza: false });
    expect(extractRoomClass('54 - יב5')).toMatchObject({ classRef: { grade: 'יב', classNumber: 5 }, isHakbatza: false });
    expect(extractRoomClass('52 הקבצה יב-1')).toMatchObject({ classRef: { grade: 'יב', classNumber: 1 }, isHakbatza: true });
    expect(extractRoomClass("06 מע' רובוטיקה")).toBeNull();

    const exams: ExamItem[] = [
      {
        id: 'm3-y5',
        date: '22.12.2026',
        isoDate: '2026-12-22',
        dayOfWeek: 'יום שלישי',
        title: 'מבחן במתמטיקה שכבה יב',
        subject: 'מתמטיקה שכבה יב',
        inferredSubject: 'מתמטיקה-3 יח"ל',
        startHour: 5,
        endHour: 6,
        startTime: '11:30',
        endTime: '13:00',
        classes: "יב'- 2...יב'- 6",
        teacherGroup: 'שלום תמר',
        room: '54 - יב5',
        rawText: '',
      },
      {
        id: 'm3-y2',
        date: '22.12.2026',
        isoDate: '2026-12-22',
        dayOfWeek: 'יום שלישי',
        title: 'מבחן במתמטיקה שכבה יב',
        subject: 'מתמטיקה שכבה יב',
        inferredSubject: 'מתמטיקה-3 יח"ל',
        startHour: 5,
        endHour: 6,
        startTime: '11:30',
        endTime: '13:00',
        classes: "יב'- 2...יב'- 6",
        teacherGroup: 'הדר תמר',
        room: '40 יב-2',
        rawText: '',
      },
      {
        id: 'm3-y3',
        date: '22.12.2026',
        isoDate: '2026-12-22',
        dayOfWeek: 'יום שלישי',
        title: 'מבחן במתמטיקה שכבה יב',
        subject: 'מתמטיקה שכבה יב',
        inferredSubject: 'מתמטיקה-3 יח"ל',
        startHour: 5,
        endHour: 6,
        startTime: '11:30',
        endTime: '13:00',
        classes: "יב'- 2...יב'- 6",
        teacherGroup: 'אורן נדב',
        room: '55 יב-3',
        rawText: '',
      },
      {
        id: 'm5-all',
        date: '22.12.2026',
        isoDate: '2026-12-22',
        dayOfWeek: 'יום שלישי',
        title: 'מבחן במתמטיקה שכבה יב',
        subject: 'מתמטיקה שכבה יב',
        inferredSubject: 'מתמטיקה-5 יח"ל',
        startHour: 5,
        endHour: 6,
        startTime: '11:30',
        endTime: '13:00',
        classes: "יב'- 2...יב'- 6",
        teacherGroup: 'שגב הילה',
        room: '52 הקבצה יב-1',
        rawText: '',
      },
      {
        id: 'all-no-class',
        date: '10.01.2027',
        isoDate: '2027-01-10',
        dayOfWeek: 'יום ראשון',
        title: 'מבחן מיפוי כללי',
        subject: 'מיפוי כללי',
        startHour: 1,
        endHour: 2,
        startTime: '08:10',
        endTime: '09:40',
        classes: '',
        teacherGroup: null,
        room: null,
        rawText: '',
      },
    ];

    const yb2 = filterExams(exams, DEFAULT_SUBJECT_FILTERS, undefined, "יב' - 2");
    expect(yb2).toHaveLength(3);
    expect(yb2[0]).toMatchObject({ id: 'm3-y2', room: '40 יב-2', examScope: 'class' });
    expect(yb2[1]).toMatchObject({ id: 'm5-all', examScope: 'all_classes' });
    expect(yb2[2]).toMatchObject({ id: 'all-no-class', examScope: 'all_classes' });
    expect(getExamClassScope(yb2[0], "יב' - 2")).toEqual({ isAllClasses: false, labelHe: "כיתה יב' - 2" });
    expect(getExamClassScope(yb2[1], "יב' - 2")).toEqual({ isAllClasses: true, labelHe: 'לכל הכיתות' });
    expect(getExamClassScope(yb2[2], "יב' - 2")).toEqual({ isAllClasses: true, labelHe: 'לכל הכיתות' });

    const yb3 = filterExams(exams, DEFAULT_SUBJECT_FILTERS, undefined, "יב' - 3");
    expect(yb3).toHaveLength(3);
    expect(yb3[0]).toMatchObject({ id: 'm3-y3', room: '55 יב-3', examScope: 'class' });
  });
});

describe('v2.3.0 regressions: always-compressed, homeroom-split math/english, and 08:10 school-wide events', () => {
  it('enforces combineConsecutive: true in loadSettings() and filterChanges() even with legacy false value', () => {
    const store = new Map<string, string>();
    store.set(
      'techniwhen_settings_v2',
      JSON.stringify({ selectedClsId: 24, combineConsecutive: false, showZeroHour: true }),
    );
    const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
    };
    try {
      const loaded = loadSettings();
      expect(loaded.combineConsecutive).toBe(true);
      expect(loaded.showZeroHour).toBe(true);
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = prevStorage;
    }

    const consecutiveChanges: ScheduleChangeItem[] = [
      {
        id: 'c1',
        date: '29.11.2026',
        isoDate: '2026-11-29',
        dayOfWeek: 'יום ראשון',
        hour: 5,
        startTime: '11:30',
        endTime: '12:15',
        type: 'cancellation',
        subject: 'מתמטיקה-3 יח"ל',
        teacher: 'הדר תמר',
        rawText: '29.11.2026, שיעור 5, הדר תמר, ביטול שעור',
      },
      {
        id: 'c2',
        date: '29.11.2026',
        isoDate: '2026-11-29',
        dayOfWeek: 'יום ראשון',
        hour: 6,
        startTime: '12:15',
        endTime: '13:00',
        type: 'cancellation',
        subject: 'מתמטיקה-3 יח"ל',
        teacher: 'הדר תמר',
        rawText: '29.11.2026, שיעור 6, הדר תמר, ביטול שעור',
      },
    ];
    const merged = filterChanges(consecutiveChanges, DEFAULT_SUBJECT_FILTERS, false);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toMatchObject({ hour: 5, endHour: 6, startTime: '11:30', endTime: '13:00' });
  });

  it('keeps only targetClass homeroom teacher for Math 3 יח"ל while preserving 4 & 5 יח"ל separation (cls=24 & cls=25)', () => {
    const makeMathCell = (hour: number) => ({
      hour,
      lessons: [
        { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour, dayIndex: 0 },
        { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour, dayIndex: 0 },
        ...(hour <= 6
          ? [
              { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '54 - יב5', hour, dayIndex: 0 },
              { subject: 'מתמטיקה-3 יח"ל', teacher: 'אורן יעל', room: '56 יב 4', hour, dayIndex: 0 },
              { subject: 'מתמטיקה-3 יח"ל', teacher: 'אורן נדב', room: '55 יב-3', hour, dayIndex: 0 },
              { subject: 'מתמטיקה-3 יח"ל', teacher: 'הדר תמר', room: '40 יב-2', hour, dayIndex: 0 },
            ]
          : []),
      ],
      changes: [],
      baselineLessons: [],
    });

    const rawDay = makeRawDay([
      makeMathCell(5),
      makeMathCell(6),
      {
        hour: 7,
        lessons: [
          { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 7, dayIndex: 0 },
          { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 7, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 8,
        lessons: [
          { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 8, dayIndex: 0 },
        ],
        changes: [],
        baselineLessons: [],
      },
    ]);

    // cls=24 (יב' - 2): Math 3 יח"ל shows ONLY הדר תמר (40 יב-2), while 4 & 5 יח"ל stay separate & merged!
    const yb2 = processDaySchedule(
      rawDay,
      DEFAULT_BELL_SCHEDULE,
      { showZeroHour: false, subjectFilters: DEFAULT_SUBJECT_FILTERS },
      [rawDay],
      "יב' - 2",
    );
    expect(yb2.blocks).toHaveLength(3);
    const m5 = yb2.blocks.find((b) => b.unitLevel === '5');
    const m4 = yb2.blocks.find((b) => b.unitLevel === '4');
    const m3 = yb2.blocks.find((b) => b.unitLevel === '3');
    expect(m5).toMatchObject({
      subject: 'מתמטיקה-5 יח"ל',
      teacher: 'שגב הילה',
      room: '52 הקבצה יב-1',
      startHour: 5,
      endHour: 8,
      startTime: '11:30',
      endTime: '15:10',
      periodCount: 4,
    });
    expect(m4).toMatchObject({
      subject: 'מתמטיקה-4 יח"ל',
      teacher: 'משה יעל',
      room: '41-יב 6',
      startHour: 5,
      endHour: 7,
      startTime: '11:30',
      endTime: '14:25',
      periodCount: 3,
    });
    expect(m3).toMatchObject({
      subject: 'מתמטיקה-3 יח"ל',
      teacher: 'הדר תמר',
      room: '40 יב-2',
      startHour: 5,
      endHour: 6,
      startTime: '11:30',
      endTime: '13:00',
      periodCount: 2,
    });
    expect(m3?.teacher).not.toContain('שלום תמר');
    expect(m3?.teacher).not.toContain('אורן יעל');
    expect(m3?.teacher).not.toContain('אורן נדב');

    // cls=25 (יב' - 3): Math 3 יח"ל shows ONLY אורן נדב (55 יב-3)!
    const yb3 = processDaySchedule(
      rawDay,
      DEFAULT_BELL_SCHEDULE,
      { showZeroHour: false, subjectFilters: DEFAULT_SUBJECT_FILTERS },
      [rawDay],
      "יב' - 3",
    );
    const m3Yb3 = yb3.blocks.find((b) => b.unitLevel === '3');
    expect(m3Yb3).toMatchObject({
      subject: 'מתמטיקה-3 יח"ל',
      teacher: 'אורן נדב',
      room: '55 יב-3',
      startHour: 5,
      endHour: 6,
      periodCount: 2,
    });

    // detectSubjects and filterChanges also exclude other classes' homeroom-only teachers for cls=24
    const bundleYb2: ScheduleBundle = {
      cls: 24,
      className: "יב' - 2",
      lastUpdated: '29.11.2026, שעה: 07:30',
      fetchedAt: new Date().toISOString(),
      source: 'live',
      bellSchedule: DEFAULT_BELL_SCHEDULE,
      weeks: { current: [rawDay], next: [] },
      changes: [
        {
          id: 'other-cls-cancel',
          date: '29.11.2026',
          isoDate: '2026-11-29',
          dayOfWeek: 'יום ראשון',
          hour: 5,
          startTime: '11:30',
          endTime: '12:15',
          type: 'cancellation',
          subject: 'מתמטיקה-3 יח"ל',
          teacher: 'שלום תמר',
          rawText: '29.11.2026, שיעור 5, שלום תמר, ביטול שעור',
        },
        {
          id: 'own-cls-cancel',
          date: '29.11.2026',
          isoDate: '2026-11-29',
          dayOfWeek: 'יום ראשון',
          hour: 5,
          startTime: '11:30',
          endTime: '12:15',
          type: 'cancellation',
          subject: 'מתמטיקה-3 יח"ל',
          teacher: 'הדר תמר',
          rawText: '29.11.2026, שיעור 5, הדר תמר, ביטול שעור',
        },
      ],
      exams: [],
      events: [],
      messages: [],
    };
    const detected = detectSubjects(bundleYb2);
    const mathOpt = detected.multiUnitSubjects.find((s) => s.baseSubject === 'מתמטיקה');
    expect(mathOpt?.unitLevels).toEqual(['3', '4', '5']);
    expect(mathOpt?.teachers).toEqual([
      'הדר תמר',
      'משה יעל',
      'שגב הילה',
    ]);

    const filteredChanges = filterChanges(
      bundleYb2.changes,
      DEFAULT_SUBJECT_FILTERS,
      true,
      bundleYb2,
      "יב' - 2",
    );
    expect(filteredChanges.map((c) => c.id)).toEqual(['own-cls-cancel']);
  });

  it('keeps 08:10 TableEventChange visible regardless of English יח"ל, לשון עולים, פיזיקה 5, or hidden subject filters (29.11.2026)', () => {
    const changesTableHtml = `
      <table class="TTTable" dir="rtl">
        <tr>
          <td class="CName"></td>
          <td class="CTitle" data-day="0">יום ראשון 29.11</td>
        </tr>
        <tr>
          <td class="CName"><b>1<br/><span class="hour-time">08:10</span><br/><span class="hour-time">08:55</span></b></td>
          <td class="TTCell" data-day="0">
            <div class="TTChange TableEventChange">מצגת על פצועי צהל בהובלת מועצת תלמידים</div>
          </td>
        </tr>
        <tr>
          <td class="CName"><b>2<br/><span class="hour-time">08:55</span><br/><span class="hour-time">09:40</span></b></td>
          <td class="TTCell" data-day="0">
            <div class="TTLesson"><b>אנגלית-4 יח&quot;ל</b>&nbsp;&nbsp;(40 יב-2)<br/>פלג הילה</div>
            <div class="TTLesson"><b>אנגלית-5 יח&quot;ל</b>&nbsp;&nbsp;(56 יב 4)<br/>כהן תום</div>
          </td>
        </tr>
      </table>
      <div class="UpdateDate">מעודכן ל: 29.11.2026, שעה: 07:30</div>
    `;
    const baselineHtml = `
      <table class="TTTable" dir="rtl">
        <tr>
          <td class="CName"></td>
          <td class="CTitle" data-day="0">יום ראשון 29.11</td>
        </tr>
        <tr>
          <td class="CName"><b>1<br/><span class="hour-time">08:10</span><br/><span class="hour-time">08:55</span></b></td>
          <td class="TTCell" data-day="0">
            <div class="TTLesson"><b>אנגלית-4 יח&quot;ל</b>&nbsp;&nbsp;(40 יב-2)<br/>פלג הילה</div>
            <div class="TTLesson"><b>אנגלית-5 יח&quot;ל</b>&nbsp;&nbsp;(56 יב 4)<br/>כהן תום</div>
          </td>
        </tr>
        <tr>
          <td class="CName"><b>2<br/><span class="hour-time">08:55</span><br/><span class="hour-time">09:40</span></b></td>
          <td class="TTCell" data-day="0">
            <div class="TTLesson"><b>אנגלית-4 יח&quot;ל</b>&nbsp;&nbsp;(40 יב-2)<br/>פלג הילה</div>
            <div class="TTLesson"><b>אנגלית-5 יח&quot;ל</b>&nbsp;&nbsp;(56 יב 4)<br/>כהן תום</div>
          </td>
        </tr>
      </table>
      <div class="UpdateDate">מעודכן ל: 29.11.2026, שעה: 07:30</div>
    `;

    const parsedChanges = parseScheduleTable(changesTableHtml);
    const parsedBaseline = parseScheduleTable(baselineHtml);
    const attached = attachBaselineLessons(parsedChanges.days, parsedBaseline.days);

    // User selected English 5 יח"ל (while baselineLessons[0] is English 4 יח"ל!)
    const processed5 = processDaySchedule(
      attached[0],
      parsedChanges.bellSchedule,
      {
        showZeroHour: false,
        subjectFilters: {
          unitLevels: { אנגלית: '5' },
          includeLashonOlim: false,
          includePhysics5: false,
          hiddenSubjects: ['אנגלית'],
        },
      },
      attached,
      "יב' - 2",
    );

    expect(processed5.blocks[0]).toMatchObject({
      changeType: 'event',
      subject: 'מצגת על פצועי צהל בהובלת מועצת תלמידים',
      startHour: 1,
      endHour: 1,
      startTime: '08:10',
      endTime: '08:55',
    });

    // Also verify when English is NOT hidden, 08:10 event + 08:55 English 5 יח"ל both show in order
    const processed5Normal = processDaySchedule(
      attached[0],
      parsedChanges.bellSchedule,
      {
        showZeroHour: false,
        subjectFilters: {
          unitLevels: { אנגלית: '5' },
          includeLashonOlim: false,
          includePhysics5: false,
          hiddenSubjects: [],
        },
      },
      attached,
      "יב' - 2",
    );
    expect(processed5Normal.blocks).toHaveLength(2);
    expect(processed5Normal.blocks[0]).toMatchObject({
      changeType: 'event',
      startHour: 1,
      startTime: '08:10',
      subject: 'מצגת על פצועי צהל בהובלת מועצת תלמידים',
      originalLesson: { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4' },
    });
    expect(processed5Normal.blocks[1]).toMatchObject({
      changeType: 'none',
      startHour: 2,
      startTime: '08:55',
      subject: 'אנגלית-5 יח"ל',
    });

    // Also verify events with "יד ושם" / "יד לבנים" are NOT dropped for grades ט'-יב',
    // while an event explicitly targeting another grade ("שכבת ט+י") IS excluded for יב'-2
    const specialEventsDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'event',
            rawText: 'ביקור ביד ושם וטקס יד לבנים',
            hour: 1,
            dayIndex: 0,
            title: 'ביקור ביד ושם וטקס יד לבנים',
            subject: 'ביקור ביד ושם וטקס יד לבנים',
          },
        ],
        baselineLessons: [
          { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52', hour: 1, dayIndex: 0 },
        ],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'event',
            rawText: 'הרצאה שכבת ט+י',
            hour: 2,
            dayIndex: 0,
            title: 'הרצאה שכבת ט+י',
            subject: 'הרצאה שכבת ט+י',
          },
        ],
        baselineLessons: [],
      },
    ]);
    const specialProcessed = processDaySchedule(
      specialEventsDay,
      DEFAULT_BELL_SCHEDULE,
      { showZeroHour: false, subjectFilters: DEFAULT_SUBJECT_FILTERS },
      [specialEventsDay],
      "יב' - 2",
    );
    expect(specialProcessed.blocks).toHaveLength(1);
    expect(specialProcessed.blocks[0].subject).toBe('ביקור ביד ושם וטקס יד לבנים');
  });
});

describe('v2.4.0 regressions: strict in-place replacement & compression for cancellations and substitutions', () => {
  it('suppresses all remaining co-teacher .TTLesson cards for a 4-teacher lab on substitution or cancellation (zero duplicate regular card)', () => {
    const rawDay = makeRawDay([
      // Hour 3: 4-teacher lab with 1 TableFillChange; Shahaf leaves the other 3 co-teachers in cell.lessons
      {
        hour: 3,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'substitution',
            rawText: "תמיר דנה <- פלג תמר 06 מע' רובוטיקה",
            hour: 3,
            dayIndex: 0,
            originalTeacher: 'תמיר דנה',
            substituteTeacher: 'פלג תמר',
            teacher: 'תמיר דנה',
            room: "06 מע' רובוטיקה",
          },
        ],
        baselineLessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'תמיר דנה', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 0 },
        ],
      },
      // Hour 7: 4-teacher lab with 1 TableFreeChange; Shahaf leaves the other 3 co-teachers in cell.lessons
      {
        hour: 7,
        lessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'משה תמר', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
          { subject: 'רובוטיקה ובקרים', teacher: 'תמיר יעל', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
          { subject: 'רובוטיקה ובקרים', teacher: 'עוז יעל', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול רובוטיקה ובקרים, ברק מיכל',
            hour: 7,
            dayIndex: 0,
            subject: 'רובוטיקה ובקרים',
            teacher: 'ברק מיכל',
          },
        ],
        baselineLessons: [
          { subject: 'רובוטיקה ובקרים', teacher: 'ברק מיכל', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
          { subject: 'רובוטיקה ובקרים', teacher: 'משה תמר', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
          { subject: 'רובוטיקה ובקרים', teacher: 'תמיר יעל', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
          { subject: 'רובוטיקה ובקרים', teacher: 'עוז יעל', room: "06 מע' רובוטיקה", hour: 7, dayIndex: 0 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks.filter((b) => b.changeType === 'none')).toHaveLength(0);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'substitution',
      subject: 'מעבדת רובוטיקה ובקרים',
      startHour: 3,
      endHour: 3,
      substituteTeacher: 'פלג תמר',
      originalTeacher: 'תמיר דנה',
      room: "06 מע' רובוטיקה",
    });
    expect(processed.blocks[1]).toMatchObject({
      changeType: 'cancellation',
      subject: 'רובוטיקה ובקרים',
      startHour: 7,
      endHour: 7,
      originalLesson: {
        subject: 'רובוטיקה ובקרים',
        teacher: 'ברק מיכל',
        room: "06 מע' רובוטיקה",
      },
    });
  });

  it('replaces אנגלית-4 יח"ל in-place while preserving parallel אנגלית-5 יח"ל, and respects יח"ל filters', () => {
    const rawDay = makeRawDay([
      {
        hour: 2,
        lessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול אנגלית-4 יח"ל, הילה פלג', // reversed First-Last name order!
            hour: 2,
            dayIndex: 0,
            subject: 'אנגלית-4 יח"ל',
            teacher: 'הילה פלג',
          },
        ],
        baselineLessons: [
          { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 },
          { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
        ],
      },
    ]);

    // When showing all English tracks: 4-unit is replaced by cancellation, 5-unit stays untouched!
    const allUnits = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });
    expect(allUnits.blocks).toHaveLength(2);
    expect(
      allUnits.blocks.find((b) => b.changeType === 'cancellation'),
    ).toMatchObject({
      subject: 'אנגלית-4 יח"ל',
      unitLevel: '4',
      originalLesson: { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2' },
    });
    expect(
      allUnits.blocks.find((b) => b.changeType === 'none'),
    ).toMatchObject({
      subject: 'אנגלית-5 יח"ל',
      unitLevel: '5',
      teacher: 'כהן תום',
    });

    // When user selects English 5 יח"ל: the 4-unit cancellation is filtered out cleanly!
    const only5 = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: { ...DEFAULT_SUBJECT_FILTERS, unitLevels: { אנגלית: '5' } },
    });
    expect(only5.blocks).toHaveLength(1);
    expect(only5.blocks[0]).toMatchObject({
      changeType: 'none',
      subject: 'אנגלית-5 יח"ל',
    });
    expect(only5.hasCancellations).toBe(false);
  });

  it('compresses consecutive cancellations (both same subject and back-to-back different subjects) into ONE rectangle while preserving all originalLessons', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול היסטוריה, תמיר עדי',
            hour: 1,
            dayIndex: 0,
            subject: 'היסטוריה',
            teacher: 'תמיר עדי',
          },
        ],
        baselineLessons: [
          { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 0 },
        ],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול אזרחות, הראל גיא',
            hour: 2,
            dayIndex: 0,
            subject: 'אזרחות',
            teacher: 'הראל גיא',
          },
        ],
        baselineLessons: [
          { subject: 'אזרחות', teacher: 'הראל גיא', room: '40 יב-2', hour: 2, dayIndex: 0 },
        ],
      },
      {
        hour: 5,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול תנ"ך, שגב דנה',
            hour: 5,
            dayIndex: 0,
            subject: 'תנ"ך',
            teacher: 'שגב דנה',
          },
        ],
        baselineLessons: [
          { subject: 'תנ"ך', teacher: 'שגב דנה', room: '79 ט-1', hour: 5, dayIndex: 0 },
        ],
      },
      {
        hour: 6,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול תנ"ך, שגב דנה',
            hour: 6,
            dayIndex: 0,
            subject: 'תנ"ך',
            teacher: 'שגב דנה',
          },
        ],
        baselineLessons: [
          { subject: 'תנ"ך', teacher: 'שגב דנה', room: '79 ט-1', hour: 6, dayIndex: 0 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(2);
    // Hours 1–2 (different cancelled subjects) compressed into ONE block
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'cancellation',
      startHour: 1,
      endHour: 2,
      startTime: '08:10',
      endTime: '09:40',
      periodCount: 2,
    });
    expect(processed.blocks[0].originalLessons).toEqual([
      { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2' },
      { subject: 'אזרחות', teacher: 'הראל גיא', room: '40 יב-2' },
    ]);

    // Hours 5–6 (same cancelled subject) compressed into ONE block
    expect(processed.blocks[1]).toMatchObject({
      changeType: 'cancellation',
      startHour: 5,
      endHour: 6,
      startTime: '11:30',
      endTime: '13:00',
      periodCount: 2,
    });
    expect(processed.blocks[1].originalLessons).toEqual([
      { subject: 'תנ"ך', teacher: 'שגב דנה', room: '79 ט-1' },
    ]);
  });

  it('compresses consecutive substitutions for the same subject (even with different adjacent substitute teachers) into ONE block showing the recovered subject', () => {
    const rawDay = makeRawDay([
      {
        hour: 3,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 1 },
        ],
        changes: [
          {
            type: 'substitution',
            rawText: "תמיר דנה <- פלג תמר 06 מע' רובוטיקה",
            hour: 3,
            dayIndex: 1,
            originalTeacher: 'תמיר דנה',
            substituteTeacher: 'פלג תמר',
            teacher: 'תמיר דנה',
            room: "06 מע' רובוטיקה",
          },
        ],
        baselineLessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'תמיר דנה', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 3, dayIndex: 1 },
        ],
      },
      {
        hour: 4,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 4, dayIndex: 1 },
        ],
        changes: [
          {
            type: 'substitution',
            rawText: 'תמיר דנה <- עוז יעל',
            hour: 4,
            dayIndex: 1,
            originalTeacher: 'תמיר דנה',
            substituteTeacher: 'עוז יעל',
            teacher: 'תמיר דנה',
            room: '',
          },
        ],
        baselineLessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'תמיר דנה', room: '', hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'פלג תמר', room: "06 מע' רובוטיקה", hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'עוז יעל', room: '', hour: 4, dayIndex: 1 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 4, dayIndex: 1 },
        ],
      },
    ]);

    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    expect(processed.blocks).toHaveLength(1);
    expect(processed.blocks[0]).toMatchObject({
      changeType: 'substitution',
      subject: 'מעבדת רובוטיקה ובקרים',
      startHour: 3,
      endHour: 4,
      startTime: '09:55',
      endTime: '11:25',
      periodCount: 2,
      originalTeacher: 'תמיר דנה',
      substituteTeacher: 'פלג תמר, עוז יעל',
      room: "06 מע' רובוטיקה",
    });
  });

  it('does not suppress own-class homeroom Math-3 when another class Math-3 is cancelled, and suppresses other classes Math-3 when own-class is cancelled', () => {
    const baseMathLessons = (hour: number) => [
      { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour, dayIndex: 0 },
      { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour, dayIndex: 0 },
      { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '54 - יב5', hour, dayIndex: 0 },
      { subject: 'מתמטיקה-3 יח"ל', teacher: 'אורן נדב', room: '55 יב-3', hour, dayIndex: 0 },
      { subject: 'מתמטיקה-3 יח"ל', teacher: 'הדר תמר', room: '40 יב-2', hour, dayIndex: 0 },
    ];

    const rawDay = makeRawDay([
      // Hour 5: only יב-5 & יב-3 cancelled -> יב-2 (הדר תמר) stays NORMAL!
      {
        hour: 5,
        lessons: [
          { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 5, dayIndex: 0 },
          { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 5, dayIndex: 0 },
          { subject: 'מתמטיקה-3 יח"ל', teacher: 'הדר תמר', room: '40 יב-2', hour: 5, dayIndex: 0 },
        ],
        changes: [
          { type: 'cancellation', rawText: 'ביטול מתמטיקה-3 יח"ל, שלום תמר', hour: 5, dayIndex: 0, subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר' },
          { type: 'cancellation', rawText: 'ביטול מתמטיקה-3 יח"ל, אורן נדב', hour: 5, dayIndex: 0, subject: 'מתמטיקה-3 יח"ל', teacher: 'אורן נדב' },
        ],
        baselineLessons: baseMathLessons(5),
      },
      // Hour 7: יב-2 (הדר תמר) IS cancelled -> other classes Math-3 suppressed, Math-4 & Math-5 preserved!
      {
        hour: 7,
        lessons: [
          { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 7, dayIndex: 0 },
          { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 7, dayIndex: 0 },
          { subject: 'מתמטיקה-3 יח"ל', teacher: 'אורן נדב', room: '55 יב-3', hour: 7, dayIndex: 0 },
        ],
        changes: [
          { type: 'cancellation', rawText: 'ביטול מתמטיקה-3 יח"ל, הדר תמר', hour: 7, dayIndex: 0, subject: 'מתמטיקה-3 יח"ל', teacher: 'הדר תמר' },
        ],
        baselineLessons: baseMathLessons(7),
      },
    ]);

    const processed = processDaySchedule(
      rawDay,
      DEFAULT_BELL_SCHEDULE,
      { showZeroHour: false, subjectFilters: { ...DEFAULT_SUBJECT_FILTERS, unitLevels: { מתמטיקה: '3' } } },
      [rawDay],
      "יב' - 2",
    );

    expect(processed.blocks).toHaveLength(2);
    expect(processed.blocks[0]).toMatchObject({
      startHour: 5,
      changeType: 'none',
      subject: 'מתמטיקה-3 יח"ל',
      teacher: 'הדר תמר',
    });
    expect(processed.blocks[1]).toMatchObject({
      startHour: 7,
      changeType: 'cancellation',
      subject: 'מתמטיקה-3 יח"ל',
      teacher: 'הדר תמר',
    });
  });

  it('renders subject name on substitution cards, hides subject & teacher on cancellation cards, and preserves full originalLessons in DetailSheet', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול היסטוריה, תמיר עדי',
            hour: 1,
            dayIndex: 0,
            subject: 'היסטוריה',
            teacher: 'תמיר עדי',
          },
        ],
        baselineLessons: [
          { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 0 },
        ],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול אזרחות, הראל גיא',
            hour: 2,
            dayIndex: 0,
            subject: 'אזרחות',
            teacher: 'הראל גיא',
          },
        ],
        baselineLessons: [
          { subject: 'אזרחות', teacher: 'הראל גיא', room: '40 יב-2', hour: 2, dayIndex: 0 },
        ],
      },
      {
        hour: 3,
        lessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 0 },
        ],
        changes: [
          {
            type: 'substitution',
            rawText: "תמיר דנה <- פלג תמר 06 מע' רובוטיקה",
            hour: 3,
            dayIndex: 0,
            originalTeacher: 'תמיר דנה',
            substituteTeacher: 'פלג תמר',
            teacher: 'תמיר דנה',
            room: "06 מע' רובוטיקה",
          },
        ],
        baselineLessons: [
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'תמיר דנה', room: '', hour: 3, dayIndex: 0 },
          { subject: 'מעבדת רובוטיקה ובקרים', teacher: 'כהן גיא', room: '', hour: 3, dayIndex: 0 },
        ],
      },
    ]);

    const day = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    const scheduleHtml = renderToStaticMarkup(
      React.createElement(ScheduleView, {
        currentWeek: [day],
        nextWeek: [],
        weekMode: 'current',
        onWeekModeChange: () => {},
        selectedDayIndex: 0,
        onSelectDayIndex: () => {},
        lastUpdated: '29.11.2026, שעה: 10:00',
        onSelectBlock: () => {},
      }),
    );

    // Cancellation card hides subject & teacher names, shows minimal "שיעור מבוטל" + "בוטל" + time/hours
    expect(scheduleHtml).toContain('שיעור מבוטל');
    expect(scheduleHtml).toContain('בוטל');
    expect(scheduleHtml).toContain('08:10–09:40');
    expect(scheduleHtml).toContain('שעות 1–2');
    expect(scheduleHtml).not.toContain('היסטוריה');
    expect(scheduleHtml).not.toContain('אזרחות');
    expect(scheduleHtml).not.toContain('תמיר עדי');
    expect(scheduleHtml).not.toContain('הראל גיא');

    // Substitution card clearly shows the recovered subject name + badge + substitute teacher + room
    expect(scheduleHtml).toContain('מעבדת רובוטיקה ובקרים');
    expect(scheduleHtml).toContain('החלפת מורה');
    expect(scheduleHtml).toContain('מילוי מקום פלג תמר');
    expect(scheduleHtml).toContain("06 מע&#x27; רובוטיקה");

    // DetailSheet for the compressed cancellation shows "שיעור מבוטל" hero + both original lessons under "השיעור המקורי שהוחלף"
    const detailHtml = renderToStaticMarkup(
      React.createElement(DetailSheet, {
        detail: { kind: 'block', item: day.blocks[0], dayName: day.dayName },
        onClose: () => {},
      }),
    );
    expect(detailHtml).toContain('שיעור מבוטל');
    expect(detailHtml).toContain('השיעור המקורי שהוחלף');
    expect(detailHtml).toContain('היסטוריה');
    expect(detailHtml).toContain('אזרחות');
    expect(detailHtml).toContain('תמיר עדי');
    expect(detailHtml).toContain('הראל גיא');
  });
});

describe('Background sync window & resume catch-up (v2.6.0)', () => {
  it('allows daytime background sync (06:00–17:15) and once-per-evening 22:00 slot while blocking quiet hours', () => {
    // 05:30 -> quiet hours
    const r0530 = shouldRunBackgroundSync(new Date(2026, 10, 30, 5, 30, 0), null);
    expect(r0530.allowed).toBe(false);
    expect(r0530.reason).toBe('quiet-hours');

    // 06:00 and 17:10 -> allowed daytime window
    expect(shouldRunBackgroundSync(new Date(2026, 10, 30, 6, 0, 0), null).allowed).toBe(true);
    expect(shouldRunBackgroundSync(new Date(2026, 10, 30, 17, 10, 0), null).allowed).toBe(true);

    // 18:00 and 21:59 -> quiet evening hours
    expect(shouldRunBackgroundSync(new Date(2026, 10, 30, 18, 0, 0), null).allowed).toBe(false);
    expect(shouldRunBackgroundSync(new Date(2026, 10, 30, 21, 59, 0), null).allowed).toBe(false);

    // 22:05 -> allowed once per date
    const first22 = shouldRunBackgroundSync(new Date(2026, 10, 30, 22, 5, 0), null);
    expect(first22.allowed).toBe(true);
    expect(first22.isEveningSlot).toBe(true);
    expect(first22.dateKey).toBe('2026-11-30');

    // 22:40 same evening after already synced -> blocked
    const second22 = shouldRunBackgroundSync(new Date(2026, 10, 30, 22, 40, 0), '2026-11-30');
    expect(second22.allowed).toBe(false);
    expect(second22.reason).toBe('evening-already-synced');

    // 23:00 -> quiet overnight
    expect(shouldRunBackgroundSync(new Date(2026, 10, 30, 23, 0, 0), null).allowed).toBe(false);
  });

  it('catches up on resume when >=30m elapsed in active hours or when a scheduled slot was crossed', () => {
    // 2 minutes ago -> no catch-up needed
    const nowDay = new Date(2026, 10, 30, 10, 0, 0);
    const twoMinAgo = new Date(2026, 10, 30, 9, 58, 0).toISOString();
    expect(shouldCatchUpOnResume(twoMinAgo, nowDay)).toBe(false);

    // 35 minutes ago in daytime -> catch up
    const thirtyFiveMinAgo = new Date(2026, 10, 30, 9, 25, 0).toISOString();
    expect(shouldCatchUpOnResume(thirtyFiveMinAgo, nowDay)).toBe(true);

    // Last synced at 19:00, resumed at 22:15 (crossed 22:00 slot) -> catch up
    const last1900 = new Date(2026, 10, 30, 19, 0, 0).toISOString();
    expect(shouldCatchUpOnResume(last1900, new Date(2026, 10, 30, 22, 15, 0))).toBe(true);

    // Last synced at 19:00, resumed at 20:30 (still before 22:00 slot) -> stay quiet
    expect(shouldCatchUpOnResume(last1900, new Date(2026, 10, 30, 20, 30, 0))).toBe(false);
  });
});

describe('v3.0.0 Live Now & Next Lesson + ICS Calendar Export', () => {
  it('computes before_day, in_lesson, break, after_day, and day_off while skipping cancellations', () => {
    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול היסטוריה, כהן דנה',
            hour: 1,
            dayIndex: 0,
            subject: 'היסטוריה',
            teacher: 'כהן דנה',
          },
        ],
        baselineLessons: [
          { subject: 'היסטוריה', teacher: 'כהן דנה', room: '40 יב-2', hour: 1, dayIndex: 0 },
        ],
      },
      {
        hour: 2,
        lessons: [{ subject: 'אנגלית-5 יח"ל', teacher: 'לוי יואב', room: '40 יב-2', hour: 2, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 3,
        lessons: [{ subject: 'מתמטיקה-5 יח"ל', teacher: 'ברק מיכל', room: '52', hour: 3, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
    ]);
    const day = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });

    // Hour 1 (08:10-08:55) is cancelled -> day actually starts at Hour 2 (08:55)!
    const before = getLiveLessonState(day, new Date(2026, 11, 13, 8, 20, 0));
    expect(before.status).toBe('before_day');
    expect(before.dayStartTime).toBe('08:55');
    expect(before.dayEndTime).toBe('10:40');
    expect(before.nextBlock?.subject).toBe('אנגלית-5 יח"ל');
    expect(before.minutesUntilNext).toBe(35);

    // During Hour 2 (09:15) -> in_lesson with progress & nextBlock = Math
    const inLesson = getLiveLessonState(day, new Date(2026, 11, 13, 9, 15, 0));
    expect(inLesson.status).toBe('in_lesson');
    expect(inLesson.currentBlock?.subject).toBe('אנגלית-5 יח"ל');
    expect(inLesson.nextBlock?.subject).toBe('מתמטיקה-5 יח"ל');
    expect(inLesson.minutesRemaining).toBe(25);
    expect(inLesson.progressPercent).toBeGreaterThan(40);

    // During break (09:47, between 09:40 and 09:55) -> break
    const onBreak = getLiveLessonState(day, new Date(2026, 11, 13, 9, 47, 0));
    expect(onBreak.status).toBe('break');
    expect(onBreak.nextBlock?.subject).toBe('מתמטיקה-5 יח"ל');
    expect(onBreak.minutesUntilNext).toBe(8);

    // After day (11:00) -> after_day
    const after = getLiveLessonState(day, new Date(2026, 11, 13, 11, 0, 0));
    expect(after.status).toBe('after_day');
    expect(after.progressPercent).toBe(100);

    // Null day -> day_off
    expect(getLiveLessonState(null, new Date(2026, 11, 13, 10, 0, 0)).status).toBe('day_off');
  });

  it('generates RFC-5545 .ics calendars for exams (with VALARM) and weekly schedule (skipping cancellations)', () => {
    const exams: ExamItem[] = [
      {
        id: 'ex-ics-1',
        date: '22.12.2026',
        isoDate: '2026-12-22',
        dayOfWeek: 'יום שלישי',
        title: 'מבחן במתמטיקה שכבה יב',
        subject: 'מתמטיקה',
        inferredSubject: 'מתמטיקה-5 יח"ל',
        startHour: 5,
        endHour: 6,
        startTime: '11:30',
        endTime: '13:00',
        classes: "יב'- 2",
        teacherGroup: 'ברק מיכל',
        room: '52 הקבצה יב-1',
        rawText: '',
      },
    ];
    const examIcs = generateExamsIcs(exams, "יב' - 2", new Date('2026-12-13T10:00:00Z'));
    expect(examIcs).toContain('BEGIN:VCALENDAR');
    expect(examIcs).toContain('DTSTART;TZID=Asia/Jerusalem:20261222T113000');
    expect(examIcs).toContain('DTEND;TZID=Asia/Jerusalem:20261222T130000');
    expect(examIcs).toContain('SUMMARY:מבחן: מתמטיקה-5 יח"ל');
    expect(examIcs).toContain('LOCATION:52 הקבצה יב-1');
    expect(examIcs).toContain('BEGIN:VALARM');
    expect(examIcs).toContain('TRIGGER:-P1D');
    expect(examIcs).toContain('END:VCALENDAR');

    const rawDay = makeRawDay([
      {
        hour: 1,
        lessons: [{ subject: 'פיסיקה-5 יח"ל', teacher: 'כהן דנה', room: '41', hour: 1, dayIndex: 0 }],
        changes: [],
        baselineLessons: [],
      },
      {
        hour: 2,
        lessons: [],
        changes: [
          {
            type: 'cancellation',
            rawText: 'ביטול היסטוריה, לוי יואב',
            hour: 2,
            dayIndex: 0,
            subject: 'היסטוריה',
            teacher: 'לוי יואב',
          },
        ],
        baselineLessons: [],
      },
    ]);
    const processed = processDaySchedule(rawDay, DEFAULT_BELL_SCHEDULE, {
      showZeroHour: false,
      subjectFilters: DEFAULT_SUBJECT_FILTERS,
    });
    const weekIcs = generateWeekScheduleIcs([processed], "יב' - 2", new Date('2026-12-13T10:00:00Z'));
    expect(weekIcs).toContain('SUMMARY:פיסיקה-5 יח"ל');
    expect(weekIcs).not.toContain('היסטוריה');
  });
});
