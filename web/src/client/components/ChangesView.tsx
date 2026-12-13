import React, { useMemo, useState } from "react";
import { ScheduleChangeItem } from "../../shared/types";
import { formatHoursRangeHe } from "../../shared/scheduleEngine";
import { ClockIcon, MapPinIcon, UserIcon } from "./Icons";
import { EmptyIllustration, WavyRule } from "./SketchIllustrations";

interface ChangesViewProps {
  changes: ScheduleChangeItem[];
  onSelectChange: (item: ScheduleChangeItem) => void;
}

type FilterMode = "all" | "cancellation" | "substitution";

export const ChangesView: React.FC<ChangesViewProps> = ({
  changes,
  onSelectChange,
}) => {
  const [filter, setFilter] = useState<FilterMode>("all");

  const counts = useMemo(() => {
    let cancel = 0;
    let sub = 0;
    for (const c of changes) {
      if (c.type === "cancellation") cancel++;
      else sub++;
    }
    return { all: changes.length, cancel, sub };
  }, [changes]);

  const filtered = useMemo(() => {
    if (filter === "all") return changes;
    return changes.filter((c) => c.type === filter);
  }, [changes, filter]);

  const grouped = useMemo(() => {
    const map = new Map<string, { label: string; items: ScheduleChangeItem[] }>();
    for (const item of filtered) {
      const key = item.date;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(key, {
          label: `${item.dayOfWeek} • ${item.date}`,
          items: [item],
        });
      }
    }
    return Array.from(map.values());
  }, [filtered]);

  return (
    <section aria-label="שינויים במערכת">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <span className="sk-highlight">שינויים במערכת</span>
          </h1>
          <p className="page-subtitle">ביטולים והחלפות מורה מסוננים לפי המקצועות שלך</p>
        </div>
      </div>

      <div className="filter-chips" role="tablist">
        <button
          type="button"
          className={`chip-btn ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          הכל ({counts.all})
        </button>
        <button
          type="button"
          className={`chip-btn ${filter === "cancellation" ? "active" : ""}`}
          onClick={() => setFilter("cancellation")}
        >
          ביטולים ({counts.cancel})
        </button>
        <button
          type="button"
          className={`chip-btn ${filter === "substitution" ? "active" : ""}`}
          onClick={() => setFilter("substitution")}
        >
          החלפות מורה ({counts.sub})
        </button>
      </div>

      <div className="sk-divider-wrap">
        <WavyRule />
      </div>

      {grouped.length === 0 ? (
        <div className="empty-state sk-dashed-box">
          <div className="empty-illustration-wrap">
            <EmptyIllustration kind="changes" size={150} />
          </div>
          <div className="empty-title">אין שינויים להצגה</div>
          <div className="empty-sub">
            המערכת פועלת כרגיל ללא ביטולים או החלפות מורה בהתאם לסינון המקצועות שלך.
          </div>
        </div>
      ) : (
        grouped.map((group) => (
          <div className="date-group" key={group.label}>
            <div className="date-group-label">
              <span>{group.label}</span>
              <span className="date-group-count tabular-nums">{group.items.length}</span>
            </div>
            <div className="lesson-list">
              {group.items.map((item, idx) => {
                const isCancel = item.type === "cancellation";
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`info-card sk-pop-in ${
                      isCancel ? "accent-cancel sk-card--striped" : "accent-sub"
                    }`}
                    style={
                      {
                        "--subj": isCancel ? "var(--sem-cancel)" : "var(--sem-sub)",
                        "--stagger": idx,
                      } as React.CSSProperties
                    }
                    onClick={() => onSelectChange(item)}
                  >
                    <div className="info-card-header">
                      <span
                        className="info-card-title"
                        style={isCancel ? { color: "var(--sem-cancel)" } : undefined}
                      >
                        {isCancel ? "שיעור מבוטל" : item.subject || item.teacher}
                      </span>
                      <span className={`status-pill ${item.type}`}>
                        {isCancel ? "ביטול" : "החלפת מורה"}
                      </span>
                    </div>

                    <div className="info-card-sub">
                      {isCancel
                        ? `שיעור בוטל • ${formatHoursRangeHe(item.hour, item.endHour ?? item.hour)}`
                        : `${item.substituteTeacher ? `מילוי מקום: ${item.substituteTeacher}` : "החלפת מורה"} (במקום ${item.teacher})`}
                    </div>

                    <div className="info-card-footer tabular-nums">
                      <span className="info-pill-inline">
                        <ClockIcon size={13} />
                        {item.startTime}–{item.endTime} •{" "}
                        {formatHoursRangeHe(item.hour, item.endHour ?? item.hour)}
                      </span>
                      {!isCancel && item.room && (
                        <span className="info-pill-inline">
                          <MapPinIcon size={13} />
                          {item.room}
                        </span>
                      )}
                      {!isCancel && !item.room && (
                        <span className="info-pill-inline">
                          <UserIcon size={13} />
                          {item.teacher}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))
      )}
    </section>
  );
};
