import React from "react";
import { EventItem, MessageItem } from "../../shared/types";
import { formatHoursRangeHe } from "../../shared/scheduleEngine";
import { CalendarIcon, ClockIcon, MapPinIcon } from "./Icons";
import { EmptyIllustration, WavyRule } from "./SketchIllustrations";

interface EventsViewProps {
  events: EventItem[];
  messages: MessageItem[];
  onSelectEvent: (item: EventItem) => void;
}

export const EventsView: React.FC<EventsViewProps> = ({
  events,
  messages,
  onSelectEvent,
}) => {
  return (
    <section aria-label="אירועים והודעות">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <span className="sk-highlight">אירועים והודעות</span>
          </h1>
          <p className="page-subtitle">פעילויות בית ספריות והודעות כלליות לכיתה</p>
        </div>
      </div>

      <div className="sk-divider-wrap">
        <WavyRule />
      </div>

      {messages.length > 0 && (
        <div className="date-group">
          <div className="date-group-label">
            <span>הודעות כלליות</span>
            <span className="date-group-count tabular-nums">{messages.length}</span>
          </div>
          <div className="lesson-list">
            {messages.map((msg, idx) => (
              <div
                className="info-card sk-pop-in"
                key={msg.id}
                style={
                  {
                    "--subj": "var(--mk-6)",
                    "--stagger": idx,
                  } as React.CSSProperties
                }
              >
                {msg.title && <div className="info-card-title">{msg.title}</div>}
                <div className="info-card-sub" style={{ color: "var(--text-primary)" }}>
                  {msg.body}
                </div>
                {msg.date && <div className="info-card-footer">{msg.date}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {events.length === 0 && messages.length === 0 ? (
        <div className="empty-state sk-dashed-box">
          <div className="empty-illustration-wrap">
            <EmptyIllustration kind="events" size={150} />
          </div>
          <div className="empty-title">אין אירועים קרובים</div>
          <div className="empty-sub">
            אירועים, הרצאות, טיולים והודעות בית ספריות יופיעו כאן ברגע שיתפרסמו.
          </div>
        </div>
      ) : (
        events.length > 0 && (
          <div className="date-group">
            {messages.length > 0 && (
              <div className="date-group-label">
                <span>אירועים</span>
                <span className="date-group-count tabular-nums">{events.length}</span>
              </div>
            )}
            <div className="lesson-list">
              {events.map((ev, idx) => (
                <button
                  type="button"
                  key={ev.id}
                  className={`info-card accent-event sk-pop-in${
                    idx === 0 ? " sk-tape" : ""
                  }`}
                  style={
                    {
                      "--subj": "var(--sem-event)",
                      "--stagger": idx,
                    } as React.CSSProperties
                  }
                  onClick={() => onSelectEvent(ev)}
                >
                  <div className="info-card-header">
                    <span className="info-card-title">{ev.title}</span>
                    <span className="status-pill event">אירוע</span>
                  </div>

                  <div className="info-card-footer tabular-nums">
                    <span className="info-pill-inline">
                      <CalendarIcon size={13} />
                      {ev.dayOfWeek} {ev.date}
                    </span>
                    <span className="info-pill-inline">
                      <ClockIcon size={13} />
                      {ev.startTime}–{ev.endTime} (
                      {formatHoursRangeHe(ev.startHour, ev.endHour)})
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
          </div>
        )
      )}
    </section>
  );
};
