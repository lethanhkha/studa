import { SUBJECT_COLORS } from "@studa/shared";
import { Check, FileText, Pencil, Trash2 } from "lucide-react";
import { triggerOrigamiCelebration } from "../../lib/theme/skyward-helpers";
import type { EnrichedReminder } from "./useReminders";

export interface ReminderRowProps {
  reminder: EnrichedReminder;
  isOverdue?: boolean;
  onToggle: (id: string) => void;
  onEdit: (reminder: EnrichedReminder) => void;
  onDelete: (id: string) => void;
  onOpenNote?: (noteId: string) => void;
}

function formatDueAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ReminderRow({
  reminder,
  isOverdue = false,
  onToggle,
  onEdit,
  onDelete,
  onOpenNote,
}: ReminderRowProps) {
  const dotColor = SUBJECT_COLORS[reminder.subjectColor] ?? SUBJECT_COLORS.cobalt;
  const priorityLabel =
    reminder.priority === "high"
      ? "Cao"
      : reminder.priority === "low"
        ? "Thấp"
        : "Trung bình";
  const priorityColor =
    reminder.priority === "high"
      ? "var(--status-danger)"
      : reminder.priority === "low"
        ? "var(--text-muted)"
        : "var(--status-warning)";

  return (
    <div
      className="p-3.5 rounded-[12px] flex items-start gap-3"
      style={{
        backgroundColor: "var(--bg-surface)",
        border: `1px solid ${isOverdue && !reminder.isCompleted ? "var(--status-danger)" : "var(--border-subtle)"}`,
        boxShadow: "var(--shadow-card)",
      }}
    >
      <button
        type="button"
        onClick={(event) => {
          if (!reminder.isCompleted) {
            const rect = event.currentTarget.getBoundingClientRect();
            triggerOrigamiCelebration(rect.left + rect.width / 2, rect.top + rect.height / 2);
          }
          onToggle(reminder.id);
        }}
        className="w-5 h-5 mt-0.5 rounded-[6px] flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90"
        style={{
          backgroundColor: reminder.isCompleted ? "var(--accent-primary)" : "var(--bg-surface)",
          border: `1px solid ${reminder.isCompleted ? "var(--accent-primary)" : "var(--border-strong)"}`,
          color: "#FFFFFF",
        }}
        aria-label={reminder.isCompleted ? "Đánh dấu chưa xong" : "Đánh dấu hoàn thành"}
      >
        {reminder.isCompleted ? <Check className="w-3.5 h-3.5" strokeWidth={2} /> : null}
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <span
            className={`text-[14px] font-medium leading-[1.4] ${reminder.isCompleted ? "line-through" : ""}`}
            style={{
              color: reminder.isCompleted ? "var(--text-muted)" : "var(--text-primary)",
            }}
          >
            {reminder.title}
          </span>
          <span
            className="text-[12px] font-mono-num shrink-0"
            style={{
              color: isOverdue && !reminder.isCompleted ? "var(--status-danger)" : "var(--text-muted)",
            }}
          >
            {formatDueAt(reminder.dueAt)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="flex items-center gap-1" style={{ color: "var(--text-secondary)" }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dotColor }} />
            {reminder.subjectName}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-[4px] font-medium"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--text-secondary)",
            }}
          >
            {reminder.kind === "deadline" ? "Deadline" : "Ôn tập"}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-[4px] font-medium"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: priorityColor,
            }}
          >
            {priorityLabel}
          </span>
          {reminder.noteId && reminder.noteTitle && onOpenNote ? (
            <button
              type="button"
              onClick={() => onOpenNote(reminder.noteId!)}
              className="flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: "var(--accent-primary)" }}
            >
              <FileText className="w-3 h-3" strokeWidth={1.5} />
              <span className="truncate max-w-[180px]">{reminder.noteTitle}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onEdit(reminder)}
          className="p-1.5 rounded-[6px] cursor-pointer"
          style={{ color: "var(--text-muted)" }}
          aria-label="Sửa lịch nhắc"
        >
          <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(reminder.id)}
          className="p-1.5 rounded-[6px] cursor-pointer"
          style={{ color: "var(--text-muted)" }}
          aria-label="Xóa lịch nhắc"
        >
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
