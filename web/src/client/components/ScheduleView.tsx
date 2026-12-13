import React, { useMemo, useState } from "react";
import { DaySchedule, ScheduleBlock } from "../../shared/types";
import { formatHoursRangeHe } from "../../shared/scheduleEngine";
import { CalendarIcon } from "./Icons";
import { subjectStyle } from "../lib/subjectColors";

interface ScheduleViewProps {
  currentWeek: DaySchedule[];
  nextWeek: DaySchedule[];
  weekMode: "current" | "next";
  onWeekModeChange: (mode: "current" | "next") => void;
  selectedDayIndex: number;
  onSelectDayIndex: (idx: number) => void;
  lastUpdated: string;
  onSelectBlock: (block: ScheduleBlock, dayName: string) => void;
}

const DAY_LETTERS = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'"];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactList(text: string, sep: string, maxItems = 2): string {
  const parts = text
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= maxItems) return parts.join(sep);
  return `${parts.slice(0, maxItems).join(sep)} +${parts.length - maxItems}`;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  currentWeek,
  nextWeek,
  weekMode,
  onWeekModeChange,
  selectedDayIndex,
  onSelectDayIndex,
  lastUpdated,
  onSelectBlock,
}) => {
  const [layoutMode, setLayoutMode] = useState<"daily" | "weekly">("daily");
  const todayIso = useMemo(() => getTodayIso(), []);

  const days = weekMode === "current" ? currentWeek : nextWeek;
  const activeDay =
    days.find((d) => d.dayIndex === selectedDayIndex) ?? days[0] ?? null;

  const totalPeriods = useMemo(() => {
    if (!activeDay) return 0;
    const coveredHours = new Set<number>();
    for (const block of activeDay.blocks) {
      if (block.changeType === "cancellation") continue;
      for (let h = block.startHour; h <= block.endHour; h++) {
        coveredHours.add(h);
      }
    }
    return coveredHours.size;
  }, [activeDay]);

  return (
    <section aria-label="מערכת שעות">
      <div className="schedule-controls">
        <div className="controls-top-row">
          <div className="segmented" role="tablist" aria-label="בחירת שבוע">
            <button
              type="button"
              role="tab"
              aria-selected={weekMode === "current"}
              className={`segmented-btn ${weekMode === "current" ? "active" : ""}`}
              onClick={() => onWeekModeChange("current")}
            >
              השבוע
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={weekMode === "next"}
              className={`segmented-btn ${weekMode === "next" ? "active" : ""}`}
              onClick={() => onWeekModeChange("next")}
            >
              שבוע הבא
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {lastUpdated && (
              <span className="meta-chip tabular-nums">עודכן: {lastUpdated}</span>
            )}
            <div className="segmented desktop-only" role="tablist" aria-label="תצוגה">
              <button
                type="button"
                className={`segmented-btn ${layoutMode === "daily" ? "active" : ""}`}
                onClick={() => setLayoutMode("daily")}
              >
                יומי
              </button>
              <button
                type="button"
                className={`segmented-btn ${layoutMode === "weekly" ? "active" : ""}`}
                onClick={() => setLayoutMode("weekly")}
              >
                שבועי
              </button>
            </div>
          </div>
        </div>

        {/* Crisp Day Selector Pills (always on mobile, and in daily mode on desktop) */}
        {layoutMode === "daily" && (
          <div className="day-strip" role="tablist" aria-label="ימי השבוע">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const day = days.find((d) => d.dayIndex === idx);
              const isSelected = activeDay?.dayIndex === idx;
              const isToday = day?.isoDate === todayIso;
              return (
                <button
                  type="button"
                  key={idx}
                  role="tab"
                  aria-selected={isSelected}
                  className={`day-pill ${isSelected ? "active" : ""} ${
                    isToday ? "today" : ""
                  }`}
                  onClick={() => onSelectDayIndex(idx)}
                >
                  <span className="day-pill-letter">{DAY_LETTERS[idx]}</span>
                  <span className="day-pill-date tabular-nums">
                    {day?.dateShort || ""}
                  </span>
                  <span className="day-dots" aria-hidden="true">
                    {day?.hasCancellations && <span className="day-dot cancel" />}
                    {day?.hasSubstitutions && <span className="day-dot sub" />}
                    {day?.hasExams && <span className="day-dot exam" />}
                    {day?.hasEvents && !day?.hasCancellations && !day?.hasExams && (
                      <span className="day-dot event" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Weekly Grid View */}
      {layoutMode === "weekly" ? (
        <div className="weekly-grid">
          {days.map((day) => (
            <div className="weekly-col" key={day.dayIndex}>
              <div className="weekly-col-header">
                <div className="weekly-col-title">{day.dayName}</div>
                <div className="weekly-col-date tabular-nums">{day.dateShort}</div>
              </div>
              {day.blocks.length === 0 ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--text-tertiary)",
                    textAlign: "center",
                    padding: "16px 4px",
                  }}
                >
                  אין שיעורים
                </div>
              ) : (
                day.blocks.map((block) => {
                  const isCancellation = block.changeType === "cancellation";
                  const isSubstitution = block.changeType === "substitution";
                  const hoursRange = formatHoursRangeHe(
                    block.startHour,
                    block.endHour
                  );
                  const weeklySubText = isCancellation
                    ? block.changeBadgeHe || "בוטל"
                    : isSubstitution
                      ? [
                          block.changeBadgeHe,
                          block.substituteTeacher
                            ? `מילוי מקום ${formatCompactList(block.substituteTeacher, ", ", 1)}`
                            : null,
                          block.room ? formatCompactList(block.room, " • ", 1) : null,
                        ]
                          .filter(Boolean)
                          .join(" • ")
                      : block.changeBadgeHe ||
                        formatCompactList(block.room, " • ", 1) ||
                        formatCompactList(block.teacher, ", ", 1);

                  return (
                    <button
                      type="button"
                      key={block.id}
                      className={`weekly-mini-card type-${block.changeType}`}
                      style={subjectStyle(block.subject)}
                      onClick={() => onSelectBlock(block, day.dayName)}
                    >
                      <span className="weekly-mini-time tabular-nums">
                        {block.startTime}–{block.endTime}
                        {isCancellation || block.periodCount > 1
                          ? ` • ${hoursRange}`
                          : ""}
                      </span>
                      <span
                        className="weekly-mini-subject"
                        style={
                          isCancellation
                            ? { color: "var(--sem-cancel)" }
                            : undefined
                        }
                      >
                        {isCancellation ? "שיעור מבוטל" : block.subject}
                      </span>
                      <span className="weekly-mini-sub">{weeklySubText}</span>
                    </button>
                  );
                })
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Clean Daily Timeline View */
        activeDay && (
          <>
            <div className="day-heading-row">
              <h2 className="day-heading">
                <span>
                  {activeDay.dayName} • {activeDay.dateShort}
                </span>
                {activeDay.holiday && (
                  <span className="holiday-tag">{activeDay.holiday}</span>
                )}
              </h2>
              {totalPeriods > 0 && (
                <span className="day-count-label">{totalPeriods} שעות לימוד</span>
              )}
            </div>

            {activeDay.blocks.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <CalendarIcon size={22} />
                </div>
                <div className="empty-title">אין שיעורים ביום זה</div>
                <div className="empty-sub">
                  {activeDay.dayIndex === 5
                    ? "יום שישי פנוי לכיתה זו."
                    : "לא נמצאו שיעורים בהתאם לסינון המקצועות שבחרת."}
                </div>
              </div>
            ) : (
              <div className="lesson-list">
                {activeDay.blocks.map((block) => {
                  const isCancellation = block.changeType === "cancellation";
                  const isSubstitution = block.changeType === "substitution";
                  const hoursRange = formatHoursRangeHe(
                    block.startHour,
                    block.endHour
                  );
                  const subtitleParts: string[] = [];

                  if (isCancellation) {
                    subtitleParts.push(
                      `${block.startTime}–${block.endTime} • ${hoursRange}`
                    );
                  } else {
                    if (isSubstitution && block.substituteTeacher) {
                      subtitleParts.push(
                        `מילוי מקום ${formatCompactList(block.substituteTeacher, ", ", 2)}`
                      );
                    } else if (block.teacher) {
                      subtitleParts.push(formatCompactList(block.teacher, ", ", 2));
                    }

                    if (block.room) {
                      subtitleParts.push(formatCompactList(block.room, " • ", 2));
                    }
                  }

                  return (
                    <button
                      type="button"
                      key={block.id}
                      className={`lesson-card type-${block.changeType}`}
                      style={subjectStyle(block.subject)}
                      onClick={() => onSelectBlock(block, activeDay.dayName)}
                    >
                      <div className="lesson-time-col tabular-nums">
                        <span className="lesson-start">{block.startTime}</span>
                        <span className="lesson-end">{block.endTime}</span>
                        <span className="lesson-hours-badge">{hoursRange}</span>
                      </div>

                      <div className="lesson-body">
                        <div className="lesson-top-line">
                          <span
                            className="lesson-subject"
                            style={
                              isCancellation
                                ? {
                                    textDecoration: "none",
                                    color: "var(--sem-cancel)",
                                    opacity: 1,
                                  }
                                : undefined
                            }
                          >
                            {isCancellation ? "שיעור מבוטל" : block.subject}
                          </span>
                          {block.changeType !== "none" && block.changeBadgeHe && (
                            <span className={`status-pill ${block.changeType}`}>
                              {block.changeBadgeHe}
                            </span>
                          )}
                        </div>

                        {subtitleParts.length > 0 && (
                          <div
                            className={`lesson-meta${isCancellation ? " tabular-nums" : ""}`}
                          >
                            {subtitleParts.map((part, i) => (
                              <React.Fragment key={i}>
                                {i > 0 && <span className="meta-sep">•</span>}
                                <span>{part}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )
      )}
    </section>
  );
};
