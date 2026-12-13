import React, { useEffect, useState } from "react";
import {
  EventItem,
  ExamItem,
  ScheduleBlock,
  ScheduleChangeItem,
  StudyTask,
  StudyTaskTargetKind,
} from "../../shared/types";
import {
  formatHoursRangeHe,
  getDaysUntilIsoDate,
  getExamClassScope,
} from "../../shared/scheduleEngine";
import { getSubjectMarkerVar } from "../lib/themes";
import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  InfoIcon,
  LayersIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
} from "./Icons";
import { WavyRule } from "./SketchIllustrations";

export type DetailItem =
  | { kind: "block"; item: ScheduleBlock; dayName?: string }
  | { kind: "change"; item: ScheduleChangeItem }
  | { kind: "exam"; item: ExamItem }
  | { kind: "event"; item: EventItem };

interface DetailSheetProps {
  detail: DetailItem | null;
  selectedClassName?: string;
  tasks?: StudyTask[];
  onAddTask?: (input: {
    text: string;
    targetKind: StudyTaskTargetKind;
    targetKey: string;
    targetLabel: string;
    dueDate?: string;
  }) => void;
  onToggleTask?: (id: string) => void;
  onDeleteTask?: (id: string) => void;
  onClose: () => void;
}

function countdownText(isoDate: string): { label: string; urgent: boolean } {
  const days = getDaysUntilIsoDate(isoDate);
  if (days < 0) return { label: "הסתיים", urgent: false };
  if (days === 0) return { label: "היום!", urgent: true };
  if (days === 1) return { label: "מחר", urgent: true };
  if (days <= 7) return { label: `בעוד ${days} ימים`, urgent: true };
  return { label: `בעוד ${days} ימים`, urgent: false };
}

export const DetailSheet: React.FC<DetailSheetProps> = ({
  detail,
  selectedClassName,
  tasks = [],
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClose,
}) => {
  const [noteInput, setNoteInput] = useState("");

  useEffect(() => {
    setNoteInput("");
    if (!detail) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail, onClose]);

  if (!detail) return null;

  const renderInlineTasks = (
    targetKind: StudyTaskTargetKind,
    targetKey: string,
    targetLabel: string,
    dueDate?: string,
  ) => {
    if (!onAddTask) return null;
    const matching = tasks.filter(
      (t) => t.targetKind === targetKind && t.targetKey === targetKey,
    );
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = noteInput.trim();
      if (!cleaned) return;
      onAddTask({ text: cleaned, targetKind, targetKey, targetLabel, dueDate });
      setNoteInput("");
    };
    return (
      <div className="settings-group" style={{ marginTop: 4 }}>
        <div className="settings-group-title">הערות ומשימות הכנה (מקומי במכשיר)</div>
        <div className="settings-card" style={{ padding: 13, display: "flex", flexDirection: "column", gap: 10 }}>
          <form onSubmit={submit} style={{ display: "flex", gap: 8 }}>
            <input
              type="text"
              className="task-input"
              placeholder={
                targetKind === "exam"
                  ? "הוסף חומר ללמוד למבחן זה..."
                  : "הוסף שיעורי בית או תזכורת..."
              }
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              maxLength={140}
            />
            <button
              type="submit"
              className="action-btn primary"
              disabled={!noteInput.trim()}
              aria-label="הוסף משימה"
            >
              <PlusIcon size={15} />
            </button>
          </form>

          {matching.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {matching.map((t) => (
                <div key={t.id} className={`inline-task-item ${t.done ? "done" : ""}`}>
                  <button
                    type="button"
                    className={`task-checkbox ${t.done ? "checked" : ""}`}
                    onClick={() => onToggleTask?.(t.id)}
                    aria-label={t.done ? "סמן כלא הושלמה" : "סמן כהושלמה"}
                  >
                    {t.done && <CheckIcon size={13} />}
                  </button>
                  <span
                    className="inline-task-text"
                    onClick={() => onToggleTask?.(t.id)}
                  >
                    {t.text}
                  </span>
                  {onDeleteTask && (
                    <button
                      type="button"
                      className="pill-ghost"
                      onClick={() => onDeleteTask(t.id)}
                      aria-label="מחק משימה"
                    >
                      <TrashIcon size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    if (detail.kind === "block") {
      const b = detail.item;
      const isCancellation = b.changeType === "cancellation";
      const hoursLabel = formatHoursRangeHe(b.startHour, b.endHour);
      const originalLessonsList =
        b.originalLessons && b.originalLessons.length > 0
          ? b.originalLessons
          : b.originalLesson
            ? [b.originalLesson]
            : [];
      const heroColor = isCancellation
        ? "var(--sem-cancel)"
        : b.changeType === "substitution"
          ? "var(--sem-sub)"
          : b.changeType === "exam"
            ? "var(--sem-exam)"
            : b.changeType === "event"
              ? "var(--sem-event)"
              : getSubjectMarkerVar(b.baseSubject || b.subject);

      return (
        <>
          <div
            className={`detail-hero sk-tape ${
              isCancellation ? "sk-card--striped" : "sk-card--double"
            }`}
            style={{ "--subj": heroColor } as React.CSSProperties}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {b.changeType !== "none" && b.changeBadgeHe && (
                <span className={`status-pill ${b.changeType}`}>{b.changeBadgeHe}</span>
              )}
              {!isCancellation && b.unitLevel && (
                <span className="status-pill countdown">{b.unitLevel} יח&quot;ל</span>
              )}
              {b.periodCount > 1 && (
                <span className="meta-chip">{b.periodCount} שעות רצופות</span>
              )}
            </div>
            <h3
              className="detail-hero-title"
              style={isCancellation ? { color: "var(--sem-cancel)" } : undefined}
            >
              {isCancellation ? "שיעור מבוטל" : b.subject}
            </h3>
            {isCancellation ? (
              <div className="settings-row-sub">השיעור בוטל במערכת</div>
            ) : (
              b.changeDetails && (
                <div className="settings-row-sub">{b.changeDetails}</div>
              )
            )}
          </div>

          <div className="settings-card">
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <ClockIcon size={15} /> שעות וזמן
              </span>
              <span className="detail-kv-value tabular-nums">
                {b.startTime} – {b.endTime} • {hoursLabel}
              </span>
            </div>

            {(detail.dayName || b.dateFull) && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <CalendarIcon size={15} /> תאריך
                </span>
                <span className="detail-kv-value">
                  {[detail.dayName, b.dateFull].filter(Boolean).join(" • ")}
                </span>
              </div>
            )}

            {!isCancellation &&
              (b.changeType === "substitution" && b.substituteTeacher ? (
                <>
                  <div className="detail-kv-row">
                    <span className="detail-kv-label">
                      <UserIcon size={15} /> מורה מחליף
                    </span>
                    <span className="detail-kv-value">{b.substituteTeacher}</span>
                  </div>
                  {b.originalTeacher && (
                    <div className="detail-kv-row">
                      <span className="detail-kv-label">
                        <UserIcon size={15} /> במקום המורה
                      </span>
                      <span className="detail-kv-value">{b.originalTeacher}</span>
                    </div>
                  )}
                </>
              ) : (
                b.teacher && (
                  <div className="detail-kv-row">
                    <span className="detail-kv-label">
                      <UserIcon size={15} /> מורה
                    </span>
                    <span className="detail-kv-value">{b.teacher}</span>
                  </div>
                )
              ))}

            {!isCancellation && b.room && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <MapPinIcon size={15} /> חדר / מעבדה
                </span>
                <span className="detail-kv-value">{b.room}</span>
              </div>
            )}
          </div>

          {b.isReplaced && originalLessonsList.length > 0 && (
            <div className="settings-group">
              <div className="settings-group-title">השיעור המקורי שהוחלף</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {originalLessonsList.map((orig, idx) => (
                  <div className="settings-card" key={`${orig.subject}-${orig.teacher}-${idx}`}>
                    <div className="detail-kv-row">
                      <span className="detail-kv-label">
                        <LayersIcon size={15} /> מקצוע מקורי
                      </span>
                      <span className="detail-kv-value">{orig.subject}</span>
                    </div>
                    {orig.teacher && (
                      <div className="detail-kv-row">
                        <span className="detail-kv-label">
                          <UserIcon size={15} /> מורה מקורי
                        </span>
                        <span className="detail-kv-value">{orig.teacher}</span>
                      </div>
                    )}
                    {orig.room && (
                      <div className="detail-kv-row">
                        <span className="detail-kv-label">
                          <MapPinIcon size={15} /> חדר מקורי
                        </span>
                        <span className="detail-kv-value">{orig.room}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {b.remoteUrl && (
            <a
              href={b.remoteUrl}
              target="_blank"
              rel="noreferrer"
              className="action-btn primary full"
              style={{ textDecoration: "none" }}
            >
              פתח קישור לשיעור מרחוק
            </a>
          )}

          {!isCancellation && b.baseSubject && (
            <>
              <WavyRule />
              {renderInlineTasks("subject", b.baseSubject, b.baseSubject)}
            </>
          )}
        </>
      );
    }

    if (detail.kind === "change") {
      const c = detail.item;
      const isCancel = c.type === "cancellation";
      return (
        <>
          <div
            className={`detail-hero sk-tape ${
              isCancel ? "sk-card--striped" : "sk-card--double"
            }`}
            style={
              {
                "--subj": isCancel ? "var(--sem-cancel)" : "var(--sem-sub)",
              } as React.CSSProperties
            }
          >
            <div>
              <span className={`status-pill ${c.type}`}>
                {isCancel ? "ביטול שיעור" : "החלפת מורה"}
              </span>
            </div>
            <h3
              className="detail-hero-title"
              style={isCancel ? { color: "var(--sem-cancel)" } : undefined}
            >
              {isCancel ? "שיעור מבוטל" : c.subject || c.teacher}
            </h3>
            <div className="settings-row-sub">
              {isCancel ? "השיעור בוטל במערכת" : c.rawText}
            </div>
          </div>

          <div className="settings-card">
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <CalendarIcon size={15} /> תאריך
              </span>
              <span className="detail-kv-value">
                {c.dayOfWeek} • {c.date}
              </span>
            </div>
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <ClockIcon size={15} /> שעה
              </span>
              <span className="detail-kv-value tabular-nums">
                {c.startTime} – {c.endTime} •{" "}
                {formatHoursRangeHe(c.hour, c.endHour ?? c.hour)}
              </span>
            </div>
            {!isCancel && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <UserIcon size={15} /> מורה מקורי
                </span>
                <span className="detail-kv-value">{c.teacher}</span>
              </div>
            )}
            {c.substituteTeacher && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <UserIcon size={15} /> מורה מחליף
                </span>
                <span className="detail-kv-value">{c.substituteTeacher}</span>
              </div>
            )}
            {!isCancel && c.room && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <MapPinIcon size={15} /> חדר
                </span>
                <span className="detail-kv-value">{c.room}</span>
              </div>
            )}
          </div>
        </>
      );
    }

    if (detail.kind === "exam") {
      const ex = detail.item;
      const cd = countdownText(ex.isoDate);
      const scope = getExamClassScope(ex, selectedClassName);
      const heroColor = getSubjectMarkerVar(ex.inferredSubject || ex.subject);
      return (
        <>
          <div
            className="detail-hero sk-tape sk-card--double"
            style={{ "--subj": heroColor } as React.CSSProperties}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span className="status-pill exam">מבחן</span>
              <span
                className={`status-pill ${scope.isAllClasses ? "event" : "countdown"}`}
              >
                {scope.labelHe}
              </span>
              <span
                className={`status-pill ${cd.urgent ? "countdown-urgent" : "countdown"}`}
              >
                {cd.label}
              </span>
            </div>
            <h3 className="detail-hero-title">{ex.inferredSubject || ex.subject}</h3>
            <div className="settings-row-sub">{ex.title}</div>
          </div>

          <div className="settings-card">
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <CalendarIcon size={15} /> יום ותאריך
              </span>
              <span className="detail-kv-value">
                {ex.dayOfWeek} • {ex.date}
              </span>
            </div>
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <ClockIcon size={15} /> שעות
              </span>
              <span className="detail-kv-value tabular-nums">
                {ex.startTime} – {ex.endTime} •{" "}
                {formatHoursRangeHe(ex.startHour, ex.endHour)}
              </span>
            </div>
            {ex.teacherGroup && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <UserIcon size={15} /> קבוצת לימוד
                </span>
                <span className="detail-kv-value">{ex.teacherGroup}</span>
              </div>
            )}
            {ex.room && (
              <div className="detail-kv-row">
                <span className="detail-kv-label">
                  <MapPinIcon size={15} /> חדר בחינה
                </span>
                <span className="detail-kv-value">{ex.room}</span>
              </div>
            )}
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <InfoIcon size={15} /> כיתות
              </span>
              <span className="detail-kv-value">
                {scope.isAllClasses ? "לכל הכיתות" : selectedClassName || ex.classes}
              </span>
            </div>
          </div>

          <WavyRule />

          {renderInlineTasks(
            "exam",
            ex.id,
            `מבחן: ${ex.inferredSubject || ex.subject} (${ex.date})`,
            ex.date,
          )}
        </>
      );
    }

    const ev = detail.item;
    return (
      <>
        <div
          className="detail-hero sk-tape sk-card--double"
          style={{ "--subj": "var(--sem-event)" } as React.CSSProperties}
        >
          <div>
            <span className="status-pill event">אירוע בית ספרי</span>
          </div>
          <h3 className="detail-hero-title">{ev.title}</h3>
        </div>

        <div className="settings-card">
          <div className="detail-kv-row">
            <span className="detail-kv-label">
              <CalendarIcon size={15} /> תאריך
            </span>
            <span className="detail-kv-value">
              {ev.dayOfWeek} • {ev.date}
            </span>
          </div>
          <div className="detail-kv-row">
            <span className="detail-kv-label">
              <ClockIcon size={15} /> שעות
            </span>
            <span className="detail-kv-value tabular-nums">
              {ev.startTime} – {ev.endTime} •{" "}
              {formatHoursRangeHe(ev.startHour, ev.endHour)}
            </span>
          </div>
          {ev.room && (
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <MapPinIcon size={15} /> מיקום
              </span>
              <span className="detail-kv-value">{ev.room}</span>
            </div>
          )}
          {ev.classes && (
            <div className="detail-kv-row">
              <span className="detail-kv-label">
                <InfoIcon size={15} /> כיתות משתתפות
              </span>
              <span className="detail-kv-value">{ev.classes}</span>
            </div>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 className="sheet-title">
            <span className="sk-highlight">פרטים</span>
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="סגור"
          >
            <CloseIcon size={17} />
          </button>
        </div>
        <div className="sheet-body">{renderContent()}</div>
      </div>
    </div>
  );
};
