import React from "react";
import { ExamItem } from "../../shared/types";
import {
  formatHoursRangeHe,
  getDaysUntilIsoDate,
  getExamClassScope,
} from "../../shared/scheduleEngine";
import { CalendarIcon, ClockIcon, ExamsIcon, InfoIcon, MapPinIcon, UserIcon } from "./Icons";

interface ExamsViewProps {
  exams: ExamItem[];
  className?: string;
  onSelectExam: (item: ExamItem) => void;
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
  className,
  onSelectExam,
}) => {
  return (
    <section aria-label="לוח מבחנים">
      <div className="page-header">
        <div>
          <h1 className="page-title">לוח מבחנים</h1>
          <p className="page-subtitle">
            {exams.length > 0
              ? `${exams.length} מבחנים קרובים${className ? ` לכיתה ${className}` : ""} בהתאם למקצועות שבחרת`
              : `אין מבחנים קרובים${className ? ` לכיתה ${className}` : ""}`}
          </p>
        </div>
      </div>

      {exams.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ExamsIcon size={22} />
          </div>
          <div className="empty-title">אין מבחנים קרובים</div>
          <div className="empty-sub">
            לא נמצאו מבחנים מתוכננים עבור המקצועות והיח&quot;ל שנבחרו בהגדרות.
          </div>
        </div>
      ) : (
        <div className="lesson-list">
          {exams.map((ex) => {
            const badge = getCountdownBadge(ex.isoDate);
            const scope = getExamClassScope(ex, className);
            return (
              <button
                type="button"
                key={ex.id}
                className="info-card accent-exam"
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
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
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
