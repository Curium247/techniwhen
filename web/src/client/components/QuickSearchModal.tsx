import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DaySchedule,
  EventItem,
  ExamItem,
  ScheduleBlock,
  ScheduleChangeItem,
  StudyTask,
} from "../../shared/types";
import { CloseIcon, SearchIcon } from "./Icons";
import { EmptyIllustration } from "./SketchIllustrations";

export type QuickSearchResult =
  | {
      id: string;
      kind: "lesson";
      title: string;
      subtitle: string;
      badge: string;
      weekMode: "current" | "next";
      dayIndex: number;
      block: ScheduleBlock;
      dayName: string;
    }
  | {
      id: string;
      kind: "exam";
      title: string;
      subtitle: string;
      badge: string;
      exam: ExamItem;
    }
  | {
      id: string;
      kind: "change";
      title: string;
      subtitle: string;
      badge: string;
      change: ScheduleChangeItem;
    }
  | {
      id: string;
      kind: "event";
      title: string;
      subtitle: string;
      badge: string;
      event: EventItem;
    }
  | {
      id: string;
      kind: "task";
      title: string;
      subtitle: string;
      badge: string;
      task: StudyTask;
    };

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  currentWeek: DaySchedule[];
  nextWeek: DaySchedule[];
  exams: ExamItem[];
  changes: ScheduleChangeItem[];
  events: EventItem[];
  tasks: StudyTask[];
  onPickResult: (res: QuickSearchResult) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  currentWeek,
  nextWeek,
  exams,
  changes,
  events,
  tasks,
  onPickResult,
}) => {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const results = useMemo<QuickSearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: QuickSearchResult[] = [];

    for (const ex of exams) {
      const hay = `${ex.inferredSubject || ""} ${ex.subject} ${ex.title} ${ex.teacherGroup || ""} ${ex.room || ""} ${ex.date}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `ex-${ex.id}`,
          kind: "exam",
          title: ex.inferredSubject || ex.subject,
          subtitle: `${ex.dayOfWeek} ${ex.date} • ${ex.startTime}–${ex.endTime}${ex.room ? ` • ${ex.room}` : ""}`,
          badge: "מבחן",
          exam: ex,
        });
      }
    }

    for (const ch of changes) {
      const hay = `${ch.subject} ${ch.teacher} ${ch.substituteTeacher || ""} ${ch.room || ""} ${ch.date}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `ch-${ch.id}`,
          kind: "change",
          title: ch.type === "cancellation" ? "שיעור מבוטל" : ch.subject || ch.teacher,
          subtitle: `${ch.dayOfWeek} ${ch.date} • ${ch.startTime}–${ch.endTime}${ch.substituteTeacher ? ` • ${ch.substituteTeacher}` : ""}`,
          badge: ch.type === "cancellation" ? "בוטל" : "החלפה",
          change: ch,
        });
      }
    }

    const scanWeek = (days: DaySchedule[], weekMode: "current" | "next") => {
      const weekLabel = weekMode === "current" ? "השבוע" : "שבוע הבא";
      for (const day of days) {
        for (const blk of day.blocks) {
          if (blk.changeType === "cancellation") continue;
          const hay = `${blk.subject} ${blk.teacher} ${blk.substituteTeacher || ""} ${blk.room} ${day.dayName}`.toLowerCase();
          if (hay.includes(q)) {
            out.push({
              id: `les-${weekMode}-${day.dayIndex}-${blk.id}`,
              kind: "lesson",
              title: blk.subject,
              subtitle: `${weekLabel} • ${day.dayName} ${day.dateShort} • ${blk.startTime}–${blk.endTime}${blk.room ? ` • ${blk.room}` : ""}`,
              badge: blk.teacher ? blk.teacher.split(",")[0].trim() : "שיעור",
              weekMode,
              dayIndex: day.dayIndex,
              block: blk,
              dayName: day.dayName,
            });
          }
        }
      }
    };
    scanWeek(currentWeek, "current");
    scanWeek(nextWeek, "next");

    for (const ev of events) {
      const hay = `${ev.title} ${ev.date} ${ev.room || ""}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `ev-${ev.id}`,
          kind: "event",
          title: ev.title,
          subtitle: `${ev.dayOfWeek} ${ev.date} • ${ev.startTime}–${ev.endTime}`,
          badge: "אירוע",
          event: ev,
        });
      }
    }

    for (const task of tasks) {
      const hay = `${task.text} ${task.targetLabel}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          id: `tk-${task.id}`,
          kind: "task",
          title: task.text,
          subtitle: task.targetLabel,
          badge: task.done ? "הושלמה" : "משימה",
          task,
        });
      }
    }

    return out.slice(0, 24);
  }, [query, currentWeek, nextWeek, exams, changes, events, tasks]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop search-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="חיפוש מהיר"
    >
      <div className="search-modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="search-input-bar">
          <SearchIcon size={17} />
          <input
            ref={inputRef}
            type="search"
            className="search-modal-input"
            placeholder="חפש מקצוע, מורה, חדר, מבחן או משימה..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="סגור חיפוש"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="search-results-body">
          {!query.trim() ? (
            <div className="search-empty-hint">
              <EmptyIllustration kind="search" size={120} />
              <div>
                הקלד שם מקצוע, מורה, מספר חדר או תאריך כדי למצוא מיד במערכת, במבחנים ובמשימות.
              </div>
              <div className="search-shortcut-hint" dir="ltr">
                Ctrl + K
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="search-empty-hint sk-dashed-box">
              <EmptyIllustration kind="search" size={115} />
              <div>לא נמצאו תוצאות עבור &quot;{query}&quot;</div>
            </div>
          ) : (
            <div className="search-results-list">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="search-result-row"
                  onClick={() => {
                    onPickResult(r);
                    onClose();
                  }}
                >
                  <div className="settings-row-text">
                    <span className="settings-row-title">{r.title}</span>
                    <span className="settings-row-sub tabular-nums">{r.subtitle}</span>
                  </div>
                  <span
                    className={`status-pill ${
                      r.kind === "exam"
                        ? "exam"
                        : r.kind === "change"
                          ? r.change.type === "cancellation"
                            ? "cancellation"
                            : "substitution"
                          : r.kind === "event"
                            ? "event"
                            : "countdown"
                    }`}
                  >
                    {r.badge}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
