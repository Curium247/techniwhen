import React, { useMemo, useState } from "react";
import { EventItem, ExamItem, StudyTask } from "../../shared/types";
import {
  formatHoursRangeHe,
  getDaysUntilIsoDate,
  getExamClassScope,
} from "../../shared/scheduleEngine";
import { downloadIcsFile, generateExamsIcs } from "../../shared/icsExport";
import { getSubjectMarkerVar } from "../lib/themes";
import {
  CalendarExportIcon,
  CalendarIcon,
  ChecklistIcon,
  ClockIcon,
  InfoIcon,
  MapPinIcon,
  UserIcon,
} from "./Icons";
import { ExamCalendar } from "./ExamCalendar";
import { EmptyIllustration, WavyRule } from "./SketchIllustrations";

interface ExamsViewProps {
  exams: ExamItem[];
  events?: EventItem[];
  tasks?: StudyTask[];
  className?: string;
  onSelectExam: (item: ExamItem) => void;
  onSelectEvent?: (item: EventItem) => void;
}

function getCountdownBadge(isoDate: string): { text: string; urgent: boolean } {
  const days = getDaysUntilIsoDate(isoDate);
  if (days < 0) return { text: "עבר", urgent: false };
  if (days === 0) return { text: "היום!", urgent: true };
  if (days === 1) return { text: "מחר", urgent: true };
  if (days <= 7) return { text: `בעוד ${days} ימים`, urgent: true };
  return { text: `בעוד ${days} ימים`, urgent: false };
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  exams,
  events = [],
  tasks = [],
  className,
  onSelectExam,
  onSelectEvent,
}) => {
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const openTaskCountByExam = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      if (t.done || t.targetKind !== "exam") continue;
      map.set(t.targetKey, (map.get(t.targetKey) ?? 0) + 1);
    }
    return map;
  }, [tasks]);

  const handleExportExamsIcs = () => {
    if (exams.length === 0) return;
    const ics = generateExamsIcs(exams, className || "techniwhen");
    downloadIcsFile(ics, "techniwhen-exams.ics");
  };

  return (
    <section aria-label="לוח מבחנים">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <span className="sk-highlight">לוח מבחנים</span>
          </h1>
          <p className="page-subtitle">
            {exams.length > 0
              ? `${exams.length} מבחנים קרובים${className ? ` לכיתה ${className}` : ""} בהתאם למקצועות שבחרת`
              : `אין מבחנים קרובים${className ? ` לכיתה ${className}` : ""}`}
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div className="segmented" role="tablist" aria-label="תצוגת מבחנים">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "list"}
              className={`segmented-btn ${viewMode === "list" ? "active" : ""}`}
              onClick={() => setViewMode("list")}
            >
              רשימה
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "calendar"}
              className={`segmented-btn ${viewMode === "calendar" ? "active" : ""}`}
              onClick={() => setViewMode("calendar")}
            >
              לוח חודשי
            </button>
          </div>

          {exams.length > 0 && (
            <button
              type="button"
              className="meta-action-chip"
              onClick={handleExportExamsIcs}
              title="ייצא מבחנים ל-Google Calendar / Apple Calendar (.ics)"
            >
              <CalendarExportIcon size={14} />
              <span>ייצא ליומן (.ics)</span>
            </button>
          )}
        </div>
      </div>

      <div className="sk-divider-wrap">
        <WavyRule />
      </div>

      {viewMode === "calendar" ? (
        <ExamCalendar
          exams={exams}
          events={events}
          className={className}
          onSelectExam={onSelectExam}
          onSelectEvent={onSelectEvent ?? (() => {})}
        />
      ) : exams.length === 0 ? (
        <div className="empty-state sk-dashed-box">
          <div className="empty-illustration-wrap">
            <EmptyIllustration kind="exams" size={150} />
          </div>
          <div className="empty-title">אין מבחנים קרובים</div>
          <div className="empty-sub">
            לא נמצאו מבחנים מתוכננים עבור המקצועות והיח&quot;ל שנבחרו בהגדרות.
          </div>
        </div>
      ) : (
        <div className="lesson-list">
          {exams.map((ex, index) => {
            const badge = getCountdownBadge(ex.isoDate);
            const scope = getExamClassScope(ex, className);
            const taskCount = openTaskCountByExam.get(ex.id) ?? 0;
            const isNextFeatured = index === 0 && getDaysUntilIsoDate(ex.isoDate) >= 0;
            const markerColor = getSubjectMarkerVar(ex.inferredSubject || ex.subject);
            return (
              <button
                type="button"
                key={ex.id}
                className={`info-card accent-exam sk-pop-in${
                  isNextFeatured ? " sk-tape sk-card--double exam-featured" : ""
                }`}
                style={
                  {
                    "--subj": markerColor,
                    "--stagger": index,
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
                      <div className="info-card-sub" style={{ marginTop: 2 }}>
                        {ex.title}
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      flexShrink: 0,
                      flexWrap: "wrap",
                      justifyContent: "flex-end",
                    }}
                  >
                    {taskCount > 0 && (
                      <span className="task-mini-chip" title="משימות הכנה פתוחות">
                        <ChecklistIcon size={12} />
                        {taskCount}
                      </span>
                    )}
                    <span
                      className={`status-pill ${scope.isAllClasses ? "event" : "countdown"}`}
                    >
                      {scope.labelHe}
                    </span>
                    <span
                      className={`status-pill ${
                        badge.urgent ? "countdown-urgent" : "countdown"
                      }`}
                    >
                      {badge.text}
                    </span>
                  </div>
                </div>

                <div className="info-card-footer tabular-nums">
                  <span className="info-pill-inline">
                    <CalendarIcon size={13} />
                    {ex.dayOfWeek} {ex.date}
                  </span>
                  <span className="info-pill-inline">
                    <ClockIcon size={13} />
                    {ex.startTime}–{ex.endTime} ({formatHoursRangeHe(ex.startHour, ex.endHour)})
                  </span>
                  {ex.teacherGroup && (
                    <span className="info-pill-inline">
                      <UserIcon size={13} />
                      {ex.teacherGroup}
                    </span>
                  )}
                  {ex.room && (
                    <span className="info-pill-inline">
                      <MapPinIcon size={13} />
                      {ex.room}
                    </span>
                  )}
                  {scope.isAllClasses && (
                    <span className="info-pill-inline">
                      <InfoIcon size={13} />
                      לכל הכיתות
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
