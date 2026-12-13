import React, { useEffect, useMemo, useState } from "react";
import { DaySchedule, ScheduleBlock } from "../../shared/types";
import { formatHoursRangeHe, getLiveLessonState } from "../../shared/scheduleEngine";
import { getSubjectMarkerVar } from "../lib/themes";
import { ClockIcon, MapPinIcon, PlaneIcon, UserIcon } from "./Icons";
import { DoodleSticker, HeroBannerArt } from "./SketchIllustrations";

interface LiveNowCardProps {
  todayDay: DaySchedule | null;
  tomorrowDay: DaySchedule | null;
  onSelectBlock: (block: ScheduleBlock, dayName: string) => void;
}

function formatDurationHe(mins: number): string {
  if (mins <= 1) return "דקה";
  if (mins < 60) return `${mins} דק'`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return h === 1 ? "שעה" : `${h} שעות`;
  return `${h}:${String(m).padStart(2, "0")} שעות`;
}

export const LiveNowCard: React.FC<LiveNowCardProps> = ({
  todayDay,
  tomorrowDay,
  onSelectBlock,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const live = useMemo(() => getLiveLessonState(todayDay, now), [todayDay, now]);

  const tomorrowFirst = useMemo(() => {
    if (!tomorrowDay) return null;
    return tomorrowDay.blocks.find((b) => b.changeType !== "cancellation") ?? null;
  }, [tomorrowDay]);

  if (!todayDay && !tomorrowFirst) return null;

  if (live.status === "day_off") {
    return (
      <div
        className="live-now-card state-calm sk-tape sk-card--double sk-pop-in"
        style={{ "--subj": "var(--mk-6)" } as React.CSSProperties}
        role="status"
        aria-live="polite"
      >
        <div className="live-now-top">
          <span className="live-badge calm">
            <span className="live-dot calm" />
            יום חופשי
          </span>
          {tomorrowDay && tomorrowFirst && (
            <span className="live-end-chip tabular-nums">
              מחר מתחילים ב-{tomorrowFirst.startTime}
            </span>
          )}
        </div>
        <div className="live-now-title">
          <span className="sk-highlight">אין שיעורים היום</span>
        </div>
        <div style={{ maxWidth: 210, marginBlock: -2 }} aria-hidden="true">
          <HeroBannerArt />
        </div>
        {tomorrowDay && tomorrowFirst && (
          <div className="live-now-next">
            השיעור הראשון ב{tomorrowDay.dayName}: <strong>{tomorrowFirst.subject}</strong>
            {tomorrowFirst.room ? ` • ${tomorrowFirst.room}` : ""}
          </div>
        )}
      </div>
    );
  }

  if (live.status === "after_day") {
    return (
      <div
        className="live-now-card state-done sk-tape sk-card--double sk-pop-in"
        style={{ "--subj": "var(--mk-4)" } as React.CSSProperties}
        role="status"
        aria-live="polite"
      >
        <div className="live-now-top">
          <span className="live-badge done">
            <span className="live-dot done" />
            היום הסתיים
          </span>
          {live.dayEndTime && (
            <span className="live-end-chip tabular-nums">הסתיים ב-{live.dayEndTime}</span>
          )}
        </div>
        <div className="live-now-title-row">
          <div className="live-now-title">
            <span className="sk-highlight">סיימת את יום הלימודים</span>
          </div>
          <span className="live-now-sticker sk-float" aria-hidden="true">
            <DoodleSticker kind="sparkles" size={24} />
          </span>
        </div>
        {tomorrowDay && tomorrowFirst ? (
          <div className="live-now-next">
            מחר ({tomorrowDay.dayName}) מתחילים ב-
            <span className="tabular-nums">{tomorrowFirst.startTime}</span> •{" "}
            <strong>{tomorrowFirst.subject}</strong>
            {tomorrowFirst.room ? ` (${tomorrowFirst.room})` : ""}
          </div>
        ) : (
          <div className="live-now-next">מנוחה נעימה — נתראה ביום הלימודים הבא.</div>
        )}
      </div>
    );
  }

  if (live.status === "before_day" && live.nextBlock) {
    const nb = live.nextBlock;
    const subjColor = getSubjectMarkerVar(nb.baseSubject || nb.subject);
    return (
      <button
        type="button"
        className="live-now-card state-upcoming clickable sk-tape sk-card--double sk-pop-in"
        style={{ "--subj": subjColor } as React.CSSProperties}
        onClick={() => todayDay && onSelectBlock(nb, todayDay.dayName)}
      >
        <div className="live-now-top">
          <span className="live-badge upcoming">
            <span className="live-dot upcoming" />
            מתחילים בעוד {formatDurationHe(live.minutesUntilNext)}
          </span>
          {live.dayEndTime && (
            <span className="live-end-chip tabular-nums">סיום היום: {live.dayEndTime}</span>
          )}
        </div>
        <div className="live-now-title-row">
          <div className="live-now-title">
            <span className="sk-highlight">{nb.subject}</span>
          </div>
          <span className="live-now-sticker sk-float" aria-hidden="true">
            <DoodleSticker kind="star" size={22} />
          </span>
        </div>
        <div className="live-now-meta tabular-nums">
          <span className="info-pill-inline">
            <ClockIcon size={13} />
            {nb.startTime}–{nb.endTime} ({formatHoursRangeHe(nb.startHour, nb.endHour)})
          </span>
          {nb.room && (
            <span className="info-pill-inline">
              <MapPinIcon size={13} />
              {nb.room}
            </span>
          )}
          {nb.teacher && (
            <span className="info-pill-inline">
              <UserIcon size={13} />
              {nb.substituteTeacher || nb.teacher}
            </span>
          )}
        </div>
      </button>
    );
  }

  if (live.status === "break" && live.nextBlock) {
    const nb = live.nextBlock;
    return (
      <button
        type="button"
        className="live-now-card state-break clickable sk-tape sk-card--double sk-pop-in"
        style={{ "--subj": "var(--sem-sub)" } as React.CSSProperties}
        onClick={() => todayDay && onSelectBlock(nb, todayDay.dayName)}
      >
        <div className="live-now-top">
          <span className="live-badge break">
            <span className="live-dot break" />
            הפסקה • הבא בעוד {formatDurationHe(live.minutesUntilNext)}
          </span>
          {live.dayEndTime && (
            <span className="live-end-chip tabular-nums">סיום היום: {live.dayEndTime}</span>
          )}
        </div>
        <div className="live-now-title-row">
          <div className="live-now-title">
            הבא: <span className="sk-highlight">{nb.subject}</span>
          </div>
          <span className="live-now-sticker sk-float" aria-hidden="true">
            <DoodleSticker kind="sparkles" size={22} />
          </span>
        </div>
        <div className="live-now-meta tabular-nums">
          <span className="info-pill-inline">
            <ClockIcon size={13} />
            {nb.startTime}–{nb.endTime}
          </span>
          {nb.room && (
            <span className="info-pill-inline">
              <MapPinIcon size={13} />
              {nb.room}
            </span>
          )}
          {nb.teacher && (
            <span className="info-pill-inline">
              <UserIcon size={13} />
              {nb.substituteTeacher || nb.teacher}
            </span>
          )}
        </div>
        <div className="live-progress-wrap" aria-hidden="true">
          <div className="live-progress-track">
            <div
              className="live-progress-fill break"
              style={{ width: `${live.progressPercent}%` }}
            />
          </div>
          <span
            className="live-progress-plane"
            style={{ "--progress": `${live.progressPercent}%` } as React.CSSProperties}
          >
            <PlaneIcon size={12} />
          </span>
        </div>
      </button>
    );
  }

  if (live.status === "in_lesson" && live.currentBlock) {
    const cb = live.currentBlock;
    const subjColor = getSubjectMarkerVar(cb.baseSubject || cb.subject);
    return (
      <button
        type="button"
        className="live-now-card state-active clickable sk-tape sk-card--double sk-pop-in"
        style={{ "--subj": subjColor } as React.CSSProperties}
        onClick={() => todayDay && onSelectBlock(cb, todayDay.dayName)}
      >
        <div className="live-now-top">
          <span className="live-badge active">
            <span className="live-dot active" />
            עכשיו בשיעור • נותרו {formatDurationHe(live.minutesRemaining)}
          </span>
          {live.dayEndTime && (
            <span className="live-end-chip tabular-nums">סיום היום: {live.dayEndTime}</span>
          )}
        </div>

        <div className="live-now-title-row">
          <div className="live-now-title">
            <span className="sk-highlight">{cb.subject}</span>
          </div>
          <span className="live-now-sticker sk-float" aria-hidden="true">
            <DoodleSticker kind="plane" size={22} />
          </span>
        </div>

        <div className="live-now-meta tabular-nums">
          <span className="info-pill-inline">
            <ClockIcon size={13} />
            {cb.startTime}–{cb.endTime} ({formatHoursRangeHe(cb.startHour, cb.endHour)})
          </span>
          {cb.room && (
            <span className="info-pill-inline">
              <MapPinIcon size={13} />
              {cb.room}
            </span>
          )}
          {cb.teacher && (
            <span className="info-pill-inline">
              <UserIcon size={13} />
              {cb.substituteTeacher || cb.teacher}
            </span>
          )}
        </div>

        <div className="live-progress-wrap" aria-hidden="true">
          <div className="live-progress-track">
            <div
              className="live-progress-fill active"
              style={{ width: `${live.progressPercent}%` }}
            />
          </div>
          <span
            className="live-progress-plane"
            style={{ "--progress": `${live.progressPercent}%` } as React.CSSProperties}
          >
            <PlaneIcon size={12} />
          </span>
        </div>

        {live.nextBlock && (
          <div className="live-now-next">
            אחריו ({live.nextBlock.startTime}): <strong>{live.nextBlock.subject}</strong>
            {live.nextBlock.room ? ` • ${live.nextBlock.room}` : ""}
          </div>
        )}
      </button>
    );
  }

  return null;
};
