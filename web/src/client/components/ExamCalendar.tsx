import React, { useMemo, useState } from "react";
import { EventItem, ExamItem } from "../../shared/types";
import { formatHoursRangeHe, getExamClassScope } from "../../shared/scheduleEngine";
import { getSubjectMarkerVar } from "../lib/themes";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
} from "./Icons";

interface ExamCalendarProps {
  exams: ExamItem[];
  events: EventItem[];
  className?: string;
  onSelectExam: (item: ExamItem) => void;
  onSelectEvent: (item: EventItem) => void;
}

const HEBREW_MONTHS = [
  "ינואר",
  "פברואר",
  "מרץ",
  "אפריל",
  "מאי",
  "יוני",
  "יולי",
  "אוגוסט",
  "ספטמבר",
  "אוקטובר",
  "נובמבר",
  "דצמבר",
];

const WEEKDAY_HEADERS = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"];

function toIsoDate(year: number, month0: number, day: number): string {
  return `${year}-${String(month0 + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export const ExamCalendar: React.FC<ExamCalendarProps> = ({
  exams,
  events,
  className,
  onSelectExam,
  onSelectEvent,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(
    () => toIsoDate(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );

  // Start on the month of the next upcoming exam (or current month if none)
  const initialDate = useMemo(() => {
    const nextExam = exams.find((e) => e.isoDate >= todayIso) ?? exams[0];
    if (nextExam?.isoDate) {
      const [y, m] = nextExam.isoDate.split("-").map((n) => Number.parseInt(n, 10));
      if (y && m) return { year: y, month: m - 1, selected: nextExam.isoDate };
    }
    return { year: today.getFullYear(), month: today.getMonth(), selected: todayIso };
  }, [exams, today, todayIso]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const [selectedIso, setSelectedIso] = useState<string>(initialDate.selected);

  const examsByDate = useMemo(() => {
    const map = new Map<string, ExamItem[]>();
    for (const ex of exams) {
      if (!ex.isoDate) continue;
      const list = map.get(ex.isoDate) ?? [];
      list.push(ex);
      map.set(ex.isoDate, list);
    }
    return map;
  }, [exams]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, EventItem[]>();
    for (const ev of events) {
      if (!ev.isoDate) continue;
      const list = map.get(ev.isoDate) ?? [];
      list.push(ev);
      map.set(ev.isoDate, list);
    }
    return map;
  }, [events]);

  const cells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const out: Array<{ iso: string; dayNum: number } | null> = [];
    for (let i = 0; i < firstDow; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      out.push({ iso: toIsoDate(viewYear, viewMonth, d), dayNum: d });
    }
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const selectedExams = examsByDate.get(selectedIso) ?? [];
  const selectedEvents = eventsByDate.get(selectedIso) ?? [];

  return (
    <div className="month-calendar-wrap sk-view-enter">
      <div className="month-calendar-card sk-card--double">
        <div className="month-cal-header">
          <button
            type="button"
            className="icon-btn"
            onClick={() => shiftMonth(-1)}
            aria-label="חודש קודם"
          >
            <ChevronRightIcon size={16} />
          </button>
          <div className="month-cal-title">
            <span className="sk-highlight">
              {HEBREW_MONTHS[viewMonth]} {viewYear}
            </span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => shiftMonth(1)}
            aria-label="חודש הבא"
          >
            <ChevronLeftIcon size={16} />
          </button>
        </div>

        <div className="month-cal-weekdays" aria-hidden="true">
          {WEEKDAY_HEADERS.map((w) => (
            <span key={w} className="month-cal-weekday">
              {w}
            </span>
          ))}
        </div>

        <div className="month-cal-grid" role="grid" aria-label="לוח חודשי">
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="month-cal-cell empty" />;
            }
            const hasExam = (examsByDate.get(cell.iso)?.length ?? 0) > 0;
            const hasEvent = (eventsByDate.get(cell.iso)?.length ?? 0) > 0;
            const isSelected = cell.iso === selectedIso;
            const isToday = cell.iso === todayIso;
            return (
              <button
                key={cell.iso}
                type="button"
                className={`month-cal-cell tabular-nums ${
                  isSelected ? "selected" : ""
                } ${isToday ? "today" : ""} ${hasExam ? "has-exam" : ""}`}
                onClick={() => setSelectedIso(cell.iso)}
                aria-pressed={isSelected}
              >
                <span className="month-cal-num">{cell.dayNum}</span>
                <span className="month-cal-dots" aria-hidden="true">
                  {hasExam && <span className="day-dot exam" />}
                  {hasEvent && <span className="day-dot event" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="month-cal-legend">
          <span className="legend-item">
            <span className="day-dot exam" /> מבחן
          </span>
          <span className="legend-item">
            <span className="day-dot event" /> אירוע בית ספרי
          </span>
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="month-cal-agenda">
        <div className="day-heading-row" style={{ marginBottom: 10 }}>
          <h3 className="day-heading" style={{ fontSize: 21 }}>
            <CalendarIcon size={16} />
            <span className="tabular-nums sk-highlight">
              {selectedIso.split("-").reverse().join(".")}
            </span>
          </h3>
          <span className="day-count-label">
            {selectedExams.length + selectedEvents.length > 0
              ? `${selectedExams.length + selectedEvents.length} פריטים`
              : "יום פנוי"}
          </span>
        </div>

        {selectedExams.length === 0 && selectedEvents.length === 0 ? (
          <div className="sk-dashed-box" style={{ textAlign: "center", padding: "18px 14px" }}>
            <span className="settings-row-sub">אין מבחנים או אירועים בתאריך זה.</span>
          </div>
        ) : (
          <div className="lesson-list">
            {selectedExams.map((ex, i) => {
              const scope = getExamClassScope(ex, className);
              const markerColor = getSubjectMarkerVar(ex.inferredSubject || ex.subject);
              return (
                <button
                  type="button"
                  key={ex.id}
                  className="info-card accent-exam sk-pop-in"
                  style={
                    {
                      "--subj": markerColor,
                      "--stagger": i,
                    } as React.CSSProperties
                  }
                  onClick={() => onSelectExam(ex)}
                >
                  <div className="info-card-header">
                    <div>
                      <div className="info-card-title">
                        {ex.inferredSubject || ex.subject}
                      </div>
                      {ex.title && ex.title !== ex.subject && (
                        <div className="info-card-sub">{ex.title}</div>
                      )}
                    </div>
                    <span className={`status-pill ${scope.isAllClasses ? "event" : "exam"}`}>
                      {scope.labelHe}
                    </span>
                  </div>
                  <div className="info-card-footer tabular-nums">
                    <span className="info-pill-inline">
                      <ClockIcon size={13} />
                      {ex.startTime}–{ex.endTime} ({formatHoursRangeHe(ex.startHour, ex.endHour)})
                    </span>
                    {ex.room && (
                      <span className="info-pill-inline">
                        <MapPinIcon size={13} />
                        {ex.room}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}

            {selectedEvents.map((ev, i) => (
              <button
                type="button"
                key={ev.id}
                className="info-card accent-event sk-pop-in"
                style={
                  {
                    "--subj": "var(--sem-event)",
                    "--stagger": selectedExams.length + i,
                  } as React.CSSProperties
                }
                onClick={() => onSelectEvent(ev)}
              >
                <div className="info-card-header">
                  <div className="info-card-title">{ev.title}</div>
                  <span className="status-pill event">אירוע</span>
                </div>
                <div className="info-card-footer tabular-nums">
                  <span className="info-pill-inline">
                    <ClockIcon size={13} />
                    {ev.startTime}–{ev.endTime} ({formatHoursRangeHe(ev.startHour, ev.endHour)})
                  </span>
                  {ev.room && (
                    <span className="info-pill-inline">
                      <MapPinIcon size={13} />
                      {ev.room}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
