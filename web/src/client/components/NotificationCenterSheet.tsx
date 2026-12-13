import React, { useEffect } from "react";
import { NotificationHistoryItem } from "../../shared/types";
import { CloseIcon, TrashIcon } from "./Icons";
import { EmptyIllustration } from "./SketchIllustrations";

interface NotificationCenterSheetProps {
  open: boolean;
  items: NotificationHistoryItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onClearHistory: () => void;
}

function formatNotifTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("he-IL", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export const NotificationCenterSheet: React.FC<NotificationCenterSheetProps> = ({
  open,
  items,
  onClose,
  onMarkAllRead,
  onClearHistory,
}) => {
  useEffect(() => {
    if (!open) return;
    onMarkAllRead();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, onMarkAllRead]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="היסטוריית התראות"
    >
      <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 className="sheet-title">
            <span className="sk-highlight">מרכז התראות</span>
          </h2>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {items.length > 0 && (
              <button
                type="button"
                className="pill-ghost"
                onClick={onClearHistory}
                aria-label="נקה היסטוריית התראות"
              >
                <TrashIcon size={14} />
                נקה
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="סגור מרכז התראות"
            >
              <CloseIcon size={17} />
            </button>
          </div>
        </div>

        <div className="sheet-body">
          {items.length === 0 ? (
            <div className="empty-state sk-dashed-box">
              <div className="empty-illustration-wrap">
                <EmptyIllustration kind="changes" size={140} />
              </div>
              <div className="empty-title">אין התראות עדיין</div>
              <div className="empty-sub">
                התראות על ביטולים, החלפות מורה ומבחנים קרובים יישמרו כאן לצפייה נוחה.
              </div>
            </div>
          ) : (
            <div className="lesson-list">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`info-card sk-pop-in ${
                    item.kind === "exam"
                      ? "accent-exam"
                      : item.kind === "change"
                        ? "accent-sub"
                        : "accent-event"
                  }`}
                  style={
                    {
                      cursor: "default",
                      "--subj":
                        item.kind === "exam"
                          ? "var(--sem-exam)"
                          : item.kind === "change"
                            ? "var(--sem-sub)"
                            : "var(--sem-event)",
                      "--stagger": idx,
                    } as React.CSSProperties
                  }
                >
                  <div className="info-card-header">
                    <div className="info-card-title" style={{ fontSize: 14.5 }}>
                      {item.title}
                    </div>
                    <span className="meta-chip tabular-nums">
                      {formatNotifTime(item.timestamp)}
                    </span>
                  </div>
                  {item.body && <div className="info-card-sub">{item.body}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
