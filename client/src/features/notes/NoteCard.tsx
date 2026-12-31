import type { Note } from "@studa/shared";
import { Archive, Pin } from "lucide-react";
import { PaperTiltCard } from "../skyward/PaperTiltCard";

export interface NoteCardProps {
  note: Note;
  selected: boolean;
  chapterTitle?: string | null;
  onSelect: (noteId: string) => void;
}

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function excerptOf(contentText: string): string {
  const normalized = contentText.replace(/\s+/g, " ").trim();
  return normalized || "Chưa có nội dung";
}

export function NoteCard({ note, selected, chapterTitle, onSelect }: NoteCardProps) {
  const title = note.title.trim() || "Ghi chú chưa đặt tên";
  const excerpt = excerptOf(note.contentText);
  const updatedAt = formatUpdatedAt(note.updatedAt);

  return (
    <PaperTiltCard maxTilt={4} className="motion-safe-card">
      <button
        type="button"
        onClick={() => onSelect(note.id)}
        aria-current={selected ? "true" : undefined}
        className="relative w-full text-left rounded-[12px] px-4 py-3 cursor-pointer overflow-hidden glass-card motion-card-surface"
        style={{
          backgroundColor: selected ? "var(--glass-card-active-bg)" : "var(--glass-card-bg)",
          border: `1.5px solid ${selected ? "var(--accent-primary)" : "var(--glass-border-subtle)"}`,
          boxShadow: selected ? "var(--glass-shadow)" : "none",
        }}
      >
        {note.isPinned ? <span className="paper-dog-ear" aria-hidden="true" /> : null}

        {chapterTitle ? (
          <div
            className="text-[11px] font-medium truncate mb-1 pr-4"
            style={{ color: "var(--text-muted)" }}
          >
            {chapterTitle}
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-2 pr-3">
          <h3
            className="text-[14px] font-semibold leading-snug line-clamp-2 min-w-0"
            style={{ color: "var(--text-primary)" }}
          >
            {title}
          </h3>
          {note.isPinned ? (
            <Pin
              className="w-3.5 h-3.5 shrink-0 mt-0.5"
              strokeWidth={1.75}
              style={{ color: "var(--coral-punch)" }}
              aria-label="Đã ghim"
            />
          ) : null}
        </div>

        <p
          className="text-[12px] leading-relaxed line-clamp-2 mt-1.5"
          style={{ color: "var(--text-secondary)" }}
        >
          {excerpt}
        </p>

        <div className="flex items-center justify-between gap-2 mt-2">
          <div
            className="text-[11px] font-mono-num"
            style={{ color: "var(--text-muted)" }}
          >
            {updatedAt}
          </div>
          {note.isArchived ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
              style={{
                backgroundColor: "var(--coral-soft)",
                color: "var(--coral-punch)",
              }}
            >
              <Archive className="w-2.5 h-2.5" strokeWidth={1.8} />
              Lưu trữ
            </span>
          ) : null}
        </div>
      </button>
    </PaperTiltCard>
  );
}
