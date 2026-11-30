import {
  DEFAULT_BELL_SCHEDULE,
  type ScheduleBundle,
} from '../shared/types';
import { findClassById } from './classes';

/**
 * Offline / upstream-unavailable fallback seed based on real techni.shahaf.site
 * cls=24 structure so the app remains usable even if the school server is temporarily down.
 */
export function buildFallbackSeedBundle(clsId: number): ScheduleBundle {
  const clsInfo = findClassById(clsId);
  const className = clsInfo?.displayName ?? `כיתה ${clsId}`;
  const nowIso = new Date().toISOString();

  return {
    cls: clsId,
    className,
    lastUpdated: 'נתוני גיבוי מקומיים (ממתין לחיבור לשרת)',
    fetchedAt: nowIso,
    source: 'seed',
    bellSchedule: DEFAULT_BELL_SCHEDULE,
    weeks: {
      current: [
        {
          dayIndex: 0,
          dayName: 'יום ראשון',
          dateShort: '15.11',
          dateFull: '15.11.2026',
          isoDate: '2026-11-15',
          holiday: null,
          cells: [
            {
              hour: 1,
              lessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 1, dayIndex: 0 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 1, dayIndex: 0 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 1, dayIndex: 0 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 1, dayIndex: 0 },
              ],
            },
            {
              hour: 2,
              lessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 0 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 0 },
              ],
            },
            {
              hour: 5,
              lessons: [
                { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 5, dayIndex: 0 },
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 5, dayIndex: 0 },
              ],
              changes: [
                {
                  type: 'cancellation',
                  rawText: 'ביטול מתמטיקה-3 יח"ל, שלום תמר',
                  hour: 5,
                  dayIndex: 0,
                  subject: 'מתמטיקה-3 יח"ל',
                  teacher: 'שלום תמר',
                },
              ],
              baselineLessons: [
                { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '40 יב-2', hour: 5, dayIndex: 0 },
                { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 5, dayIndex: 0 },
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 5, dayIndex: 0 },
              ],
            },
            {
              hour: 6,
              lessons: [
                { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 6, dayIndex: 0 },
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 6, dayIndex: 0 },
              ],
              changes: [
                {
                  type: 'cancellation',
                  rawText: 'ביטול מתמטיקה-3 יח"ל, שלום תמר',
                  hour: 6,
                  dayIndex: 0,
                  subject: 'מתמטיקה-3 יח"ל',
                  teacher: 'שלום תמר',
                },
              ],
              baselineLessons: [
                { subject: 'מתמטיקה-3 יח"ל', teacher: 'שלום תמר', room: '40 יב-2', hour: 6, dayIndex: 0 },
                { subject: 'מתמטיקה-4 יח"ל', teacher: 'משה יעל', room: '41-יב 6', hour: 6, dayIndex: 0 },
                { subject: 'מתמטיקה-5 יח"ל', teacher: 'שגב הילה', room: '52 הקבצה יב-1', hour: 6, dayIndex: 0 },
              ],
            },
          ],
        },
        {
          dayIndex: 1,
          dayName: 'יום שני',
          dateShort: '16.11',
          dateFull: '16.11.2026',
          isoDate: '2026-11-16',
          holiday: null,
          cells: [
            {
              hour: 6,
              lessons: [
                { subject: 'לשון', teacher: 'כפיר אופיר', room: '40 יב-2', hour: 6, dayIndex: 1 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'לשון', teacher: 'כפיר אופיר', room: '40 יב-2', hour: 6, dayIndex: 1 },
              ],
            },
            {
              hour: 7,
              lessons: [
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 7, dayIndex: 1 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 7, dayIndex: 1 },
              ],
            },
            {
              hour: 8,
              lessons: [
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 8, dayIndex: 1 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'פיסיקה-5 יח"ל', teacher: 'תמיר טל', room: '41-יב 6', hour: 8, dayIndex: 1 },
              ],
            },
          ],
        },
        {
          dayIndex: 2,
          dayName: 'יום שלישי',
          dateShort: '17.11',
          dateFull: '17.11.2026',
          isoDate: '2026-11-17',
          holiday: null,
          cells: [
            {
              hour: 1,
              lessons: [],
              changes: [
                {
                  type: 'cancellation',
                  rawText: 'ביטול היסטוריה, תמיר עדי',
                  hour: 1,
                  dayIndex: 2,
                  subject: 'היסטוריה',
                  teacher: 'תמיר עדי',
                },
              ],
              baselineLessons: [
                { subject: 'היסטוריה', teacher: 'תמיר עדי', room: '40 יב-2', hour: 1, dayIndex: 2 },
              ],
            },
            {
              hour: 4,
              lessons: [
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 4, dayIndex: 2 },
              ],
              changes: [
                {
                  type: 'substitution',
                  rawText: 'פלג הילה <- כהן תום 56 יב 4',
                  hour: 4,
                  dayIndex: 2,
                  originalTeacher: 'פלג הילה',
                  substituteTeacher: 'כהן תום',
                  teacher: 'פלג הילה',
                  room: '56 יב 4',
                },
              ],
              baselineLessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 4, dayIndex: 2 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 4, dayIndex: 2 },
              ],
            },
          ],
        },
        {
          dayIndex: 3,
          dayName: 'יום רביעי',
          dateShort: '18.11',
          dateFull: '18.11.2026',
          isoDate: '2026-11-18',
          holiday: null,
          cells: [
            {
              hour: 2,
              lessons: [
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 3 },
              ],
              changes: [
                {
                  type: 'cancellation',
                  rawText: 'ביטול אנגלית-4 יח"ל, פלג הילה',
                  hour: 2,
                  dayIndex: 3,
                  subject: 'אנגלית-4 יח"ל',
                  teacher: 'פלג הילה',
                },
              ],
              baselineLessons: [
                { subject: 'אנגלית-4 יח"ל', teacher: 'פלג הילה', room: '40 יב-2', hour: 2, dayIndex: 3 },
                { subject: 'אנגלית-5 יח"ל', teacher: 'כהן תום', room: '56 יב 4', hour: 2, dayIndex: 3 },
              ],
            },
          ],
        },
        {
          dayIndex: 4,
          dayName: 'יום חמישי',
          dateShort: '19.11',
          dateFull: '19.11.2026',
          isoDate: '2026-11-19',
          holiday: null,
          cells: [
            {
              hour: 1,
              lessons: [
                { subject: 'תרמודינמיקה ומנועי סילון', teacher: 'משה תמר', room: '40 יב-2', hour: 1, dayIndex: 4 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'תרמודינמיקה ומנועי סילון', teacher: 'משה תמר', room: '40 יב-2', hour: 1, dayIndex: 4 },
              ],
            },
            {
              hour: 2,
              lessons: [
                { subject: 'תרמודינמיקה ומנועי סילון', teacher: 'משה תמר', room: '40 יב-2', hour: 2, dayIndex: 4 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'תרמודינמיקה ומנועי סילון', teacher: 'משה תמר', room: '40 יב-2', hour: 2, dayIndex: 4 },
              ],
            },
            {
              hour: 7,
              lessons: [
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52 הקבצה יב-1', hour: 7, dayIndex: 4 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52 הקבצה יב-1', hour: 7, dayIndex: 4 },
              ],
            },
            {
              hour: 8,
              lessons: [
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52 הקבצה יב-1', hour: 8, dayIndex: 4 },
              ],
              changes: [],
              baselineLessons: [
                { subject: 'לשון עולים', teacher: 'כפיר גיא', room: '52 הקבצה יב-1', hour: 8, dayIndex: 4 },
              ],
            },
          ],
        },
        {
          dayIndex: 5,
          dayName: 'יום שישי',
          dateShort: '20.11',
          dateFull: '20.11.2026',
          isoDate: '2026-11-20',
          holiday: null,
          cells: [],
        },
      ],
      next: [],
    },
    changes: [
      {
        id: 'seed-chg-1',
        date: '18.11.2026',
        isoDate: '2026-11-18',
        dayOfWeek: 'יום רביעי',
        hour: 2,
        startTime: '08:55',
        endTime: '09:40',
        type: 'cancellation',
        subject: 'אנגלית-4 יח"ל',
        teacher: 'פלג הילה',
        substituteTeacher: null,
        room: null,
        rawText: '18.11.2026, שיעור 2, פלג הילה, ביטול שעור',
      },
    ],
    exams: [
      {
        id: 'seed-exam-1',
        date: '25.11.2026',
        isoDate: '2026-11-25',
        dayOfWeek: 'יום רביעי',
        title: 'מבחן תרמודינמיקה יב1+ יב2 כולל תוספת זמן',
        subject: 'תרמודינמיקה יב1+ יב2 כולל תוספת זמן',
        startHour: 3,
        endHour: 5,
        startTime: '09:55',
        endTime: '12:15',
        classes: className,
        teacherGroup: 'משה תמר',
        room: "20 מע' מחשבים",
        rawText: "25.11.2026, מבחן תרמודינמיקה יב1+ יב2 כולל תוספת זמן משיעור 3 עד שיעור 5 לכיתות: יב'- 2 בקבוצה של משה תמר, חדר: 20 מע' מחשבים",
      },
      {
        id: 'seed-exam-2',
        date: '17.12.2026',
        isoDate: '2026-12-17',
        dayOfWeek: 'יום חמישי',
        title: 'מבחן מתכונת לשון עולים יב',
        subject: 'לשון עולים יב',
        startHour: 1,
        endHour: 5,
        startTime: '08:10',
        endTime: '12:15',
        classes: "יב'- 1...יב'- 5",
        teacherGroup: 'כפיר גיא',
        room: null,
        rawText: "17.12.2026, מבחן מתכונת לשון עולים יב משיעור 1 עד שיעור 5 לכיתות: יב'- 1...יב'- 5 בקבוצה של כפיר גיא",
      },
    ],
    events: [],
    messages: [],
  };
}
