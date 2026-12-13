import { DaySchedule, ExamItem } from './types';

function escapeIcsText(raw: string): string {
  return String(raw || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function toIcsLocalDateTime(isoDate: string, hhmm: string): string | null {
  const d = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!d || !t) return null;
  const hh = t[1].padStart(2, '0');
  const mm = t[2].padStart(2, '0');
  return `${d[1]}${d[2]}${d[3]}T${hh}${mm}00`;
}

function utcStamp(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}` +
    `T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC-5545 .ics calendar file for filtered exams, compatible with
 * Google Calendar, Apple Calendar (iOS/macOS), and Outlook.
 */
export function generateExamsIcs(
  exams: ExamItem[],
  className: string,
  now: Date = new Date(),
): string {
  const stamp = utcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//techniwhen//Schedule & Exams PWA v3.0//HE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`לוח מבחנים — ${className} (techniwhen)`)}`,
    'X-WR-TIMEZONE:Asia/Jerusalem',
  ];

  for (const ex of exams) {
    const dtStart = toIcsLocalDateTime(ex.isoDate, ex.startTime || '08:10');
    const dtEnd = toIcsLocalDateTime(ex.isoDate, ex.endTime || '09:40');
    if (!dtStart || !dtEnd) continue;

    const subject = ex.inferredSubject || ex.subject || ex.title;
    const summary = `מבחן: ${subject}`;
    const descParts = [
      ex.title && ex.title !== subject ? ex.title : '',
      ex.teacherGroup ? `מורה / קבוצה: ${ex.teacherGroup}` : '',
      ex.room ? `חדר: ${ex.room}` : '',
      `כיתה: ${className}`,
      'נוצר באמצעות techniwhen',
    ].filter(Boolean);

    const uid = `exam-${ex.id.replace(/[^a-zA-Z0-9_-]/g, '')}@techniwhen`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Jerusalem:${dtStart}`,
      `DTEND;TZID=Asia/Jerusalem:${dtEnd}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
    );
    if (ex.room) {
      lines.push(`LOCATION:${escapeIcsText(ex.room)}`);
    }
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`תזכורת למבחן מחר: ${subject}`)}`,
      'TRIGGER:-P1D',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

/**
 * Generates an RFC-5545 .ics calendar file for a week's compressed schedule (skipping cancellations).
 */
export function generateWeekScheduleIcs(
  days: DaySchedule[],
  className: string,
  now: Date = new Date(),
): string {
  const stamp = utcStamp(now);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//techniwhen//Schedule & Exams PWA v3.0//HE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`מערכת שעות — ${className} (techniwhen)`)}`,
    'X-WR-TIMEZONE:Asia/Jerusalem',
  ];

  for (const day of days) {
    if (!day.isoDate) continue;
    for (const block of day.blocks) {
      if (block.changeType === 'cancellation') continue;
      const dtStart = toIcsLocalDateTime(day.isoDate, block.startTime);
      const dtEnd = toIcsLocalDateTime(day.isoDate, block.endTime);
      if (!dtStart || !dtEnd) continue;

      const prefix =
        block.changeType === 'exam'
          ? 'מבחן: '
          : block.changeType === 'substitution'
            ? 'החלפת מורה: '
            : block.changeType === 'event'
              ? 'אירוע: '
              : '';
      const summary = `${prefix}${block.subject}`;
      const descParts = [
        block.changeType === 'substitution' && block.substituteTeacher
          ? `מילוי מקום: ${block.substituteTeacher}`
          : block.teacher
            ? `מורה: ${block.teacher}`
            : '',
        block.room ? `חדר: ${block.room}` : '',
        `כיתה: ${className}`,
      ].filter(Boolean);

      const uid = `sched-${day.isoDate}-${block.id.replace(/[^a-zA-Z0-9_-]/g, '')}@techniwhen`;

      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Asia/Jerusalem:${dtStart}`,
        `DTEND;TZID=Asia/Jerusalem:${dtEnd}`,
        `SUMMARY:${escapeIcsText(summary)}`,
        `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      );
      if (block.room) {
        lines.push(`LOCATION:${escapeIcsText(block.room)}`);
      }
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcsFile(content: string, filename: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
