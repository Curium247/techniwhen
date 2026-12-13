import React, { useMemo, useState } from "react";
import { ExamItem, StudyTask, StudyTaskTargetKind } from "../../shared/types";
import { getSubjectMarkerVar } from "../lib/themes";
import { CheckIcon, PlusIcon, TrashIcon } from "./Icons";
import { EmptyIllustration, WavyRule } from "./SketchIllustrations";

interface TasksViewProps {
  tasks: StudyTask[];
  exams: ExamItem[];
  subjectOptions: string[];
  onAddTask: (input: {
    text: string;
    targetKind: StudyTaskTargetKind;
    targetKey: string;
    targetLabel: string;
    dueDate?: string;
  }) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearCompleted: () => void;
}

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  exams,
  subjectOptions,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearCompleted,
}) => {
  const [text, setText] = useState("");
  const [targetValue, setTargetValue] = useState("general::כללי");
  const [filterMode, setFilterMode] = useState<"all" | "open" | "done">("all");

  const openCount = useMemo(() => tasks.filter((t) => !t.done).length, [tasks]);
  const doneCount = tasks.length - openCount;

  const visibleTasks = useMemo(() => {
    if (filterMode === "open") return tasks.filter((t) => !t.done);
    if (filterMode === "done") return tasks.filter((t) => t.done);
    return [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
  }, [tasks, filterMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;

    const [kindRaw, keyRaw] = targetValue.split("::");
    const targetKind = (kindRaw as StudyTaskTargetKind) || "general";
    let targetLabel = "כללי";
    let dueDate: string | undefined;

    if (targetKind === "exam") {
      const ex = exams.find((x) => x.id === keyRaw);
      targetLabel = ex ? `מבחן: ${ex.inferredSubject || ex.subject} (${ex.date})` : "מבחן";
      dueDate = ex?.date;
    } else if (targetKind === "subject") {
      targetLabel = keyRaw || "מקצוע";
    }

    onAddTask({
      text: cleaned,
      targetKind,
      targetKey: keyRaw || "general",
      targetLabel,
      dueDate,
    });
    setText("");
  };

  return (
    <section aria-label="משימות והכנה למבחנים">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            <span className="sk-highlight">משימות והכנה למבחנים</span>
          </h1>
          <p className="page-subtitle">
            {tasks.length > 0
              ? `${openCount} פתוחות • ${doneCount} הושלמו • נשמר מקומית במכשיר בלבד`
              : "שיעורי בית, תזכורות ורשימות הכנה למבחנים — נשמר פרטית במכשיר שלך"}
          </p>
        </div>
      </div>

      {/* Add Task Composer */}
      <form className="task-composer-card sk-tape" onSubmit={handleSubmit}>
        <div className="task-composer-row">
          <input
            type="text"
            className="task-input"
            placeholder="הוסף משימה או חומר למבחן (לדוגמה: ללמוד פרק 4 בפיזיקה)..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={160}
            aria-label="תוכן המשימה"
          />
          <button
            type="submit"
            className="action-btn primary"
            disabled={!text.trim()}
            aria-label="הוסף משימה"
          >
            <PlusIcon size={16} />
            הוסף
          </button>
        </div>

        <div className="task-composer-meta">
          <label className="task-select-label">
            <span>שיוך:</span>
            <select
              className="task-target-select"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
            >
              <option value="general::כללי">משימה כללית</option>
              {exams.length > 0 && (
                <optgroup label="מבחנים קרובים">
                  {exams.slice(0, 12).map((ex) => (
                    <option key={ex.id} value={`exam::${ex.id}`}>
                      מבחן: {ex.inferredSubject || ex.subject} ({ex.date})
                    </option>
                  ))}
                </optgroup>
              )}
              {subjectOptions.length > 0 && (
                <optgroup label="מקצועות במערכת">
                  {subjectOptions.map((subj) => (
                    <option key={subj} value={`subject::${subj}`}>
                      {subj}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        </div>
      </form>

      {/* Filter Segmented Bar */}
      {tasks.length > 0 && (
        <div className="controls-top-row" style={{ marginBottom: 10 }}>
          <div className="segmented" role="tablist" aria-label="סינון משימות">
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === "all"}
              className={`segmented-btn ${filterMode === "all" ? "active" : ""}`}
              onClick={() => setFilterMode("all")}
            >
              הכל ({tasks.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === "open"}
              className={`segmented-btn ${filterMode === "open" ? "active" : ""}`}
              onClick={() => setFilterMode("open")}
            >
              פתוחות ({openCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === "done"}
              className={`segmented-btn ${filterMode === "done" ? "active" : ""}`}
              onClick={() => setFilterMode("done")}
            >
              הושלמו ({doneCount})
            </button>
          </div>

          {doneCount > 0 && (
            <button type="button" className="pill-ghost" onClick={onClearCompleted}>
              נקה שהושלמו
            </button>
          )}
        </div>
      )}

      <div className="sk-divider-wrap">
        <WavyRule />
      </div>

      {visibleTasks.length === 0 ? (
        <div className="empty-state sk-dashed-box">
          <div className="empty-illustration-wrap">
            <EmptyIllustration kind="tasks" size={150} />
          </div>
          <div className="empty-title">
            {tasks.length === 0 ? "אין עדיין משימות" : "אין משימות בסינון זה"}
          </div>
          <div className="empty-sub">
            {tasks.length === 0
              ? "אפשר להוסיף משימה למעלה או ללחוץ על כל מבחן/שיעור כדי להצמיד אליו רשימת הכנה."
              : "כל המשימות בקטגוריה זו טופלו."}
          </div>
        </div>
      ) : (
        <div className="lesson-list">
          {visibleTasks.map((task, idx) => {
            const taskMarker = task.done
              ? "var(--sem-sub)"
              : task.targetKind === "exam"
                ? "var(--sem-exam)"
                : task.targetKind === "subject"
                  ? getSubjectMarkerVar(task.targetKey)
                  : "var(--mk-6)";
            return (
              <div
                key={task.id}
                className={`task-row-card sk-pop-in ${task.done ? "done" : ""}`}
                style={
                  {
                    "--subj": taskMarker,
                    "--stagger": idx,
                  } as React.CSSProperties
                }
              >
                <button
                  type="button"
                  className={`task-checkbox ${task.done ? "checked" : ""}`}
                  onClick={() => onToggleTask(task.id)}
                  aria-label={task.done ? "סמן כלא הושלמה" : "סמן כהושלמה"}
                  aria-pressed={task.done}
                >
                  {task.done && <CheckIcon size={14} />}
                </button>

                <div className="task-row-body" onClick={() => onToggleTask(task.id)}>
                  <div className="task-row-text">{task.text}</div>
                  <div className="task-row-meta">
                    <span
                      className={`status-pill ${
                        task.targetKind === "exam"
                          ? "exam"
                          : task.targetKind === "subject"
                            ? "countdown"
                            : "event"
                      }`}
                    >
                      {task.targetLabel}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="icon-btn task-delete-btn"
                  onClick={() => onDeleteTask(task.id)}
                  aria-label="מחק משימה"
                >
                  <TrashIcon size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
