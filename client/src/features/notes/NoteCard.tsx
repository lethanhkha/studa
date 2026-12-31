import type { Note } from "@studa/shared";
import { Archive, ArchiveRestore, Pin, Trash2 } from "lucide-react";
import { useRef } from "react";
import { GlassTooltip } from "../../components/ui/GlassTooltip";
import { PaperTiltCard } from "../skyward/PaperTiltCard";

export interface NoteCardProps {
  note: Note;
  selected: boolean;
  chapterTitle?: string | null;
  onSelect: (noteId: string) => void;
  onTogglePin?: (note: Note) => void;
  onToggleArchive?: (note: Note) => void;
  onSoftDelete?: (note: Note, cardRect: DOMRect) => void;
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

export function NoteCard({
  note,
  selected,
  chapterTitle,
  onSelect,
  onTogglePin,
  onToggleArchive,
  onSoftDelete,
}: NoteCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const title = note.title.trim() || "Ghi chú chưa đặt tên";
  const excerpt = excerptOf(note.contentText);
  const updatedAt = formatUpdatedAt(note.updatedAt);

  return (
    <PaperTiltCard maxTilt={4} className="motion-safe-card">
      <div
        ref={cardRef}
        role="button"
        tabIndex={0}
        onClick={() => onSelect(note.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(note.id);
          }
        }}
        aria-current={selected ? "true" : undefined}
        className="group/card relative w-full text-left rounded-[12px] px-4 py-3 cursor-pointer overflow-hidden glass-card motion-card-surface outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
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

        <div className="flex items-center justify-between gap-2 mt-2.5 min-h-[26px]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-[11px] font-mono-num shrink-0"
              style={{ color: "var(--text-muted)" }}
            >
              {updatedAt}
            </span>
            {note.isArchived ? (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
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

          {onTogglePin || onToggleArchive || onSoftDelete ? (
            <div
              className={`flex items-center gap-0.5 shrink-0 transition-opacity duration-150 ${
                selected
                  ? "opacity-100"
                  : "opacity-100 md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100"
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {onTogglePin ? (
                <GlassTooltip label={note.isPinned ? "Bỏ ghim" : "Ghim ghi chú"}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePin(note);
                    }}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--glass-control-bg)]"
                    style={{
                      color: note.isPinned ? "var(--coral-punch)" : "var(--text-muted)",
                    }}
                    aria-label={note.isPinned ? "Bỏ ghim ghi chú" : "Ghim ghi chú"}
                  >
                    <Pin className="w-3.5 h-3.5" strokeWidth={1.7} />
                  </button>
                </GlassTooltip>
              ) : null}
              {onToggleArchive ? (
                <GlassTooltip label={note.isArchived ? "Bỏ lưu trữ" : "Lưu trữ ghi chú"}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleArchive(note);
                    }}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--glass-control-bg)]"
                    style={{
                      color: note.isArchived ? "var(--coral-punch)" : "var(--text-muted)",
                    }}
                    aria-label={note.isArchived ? "Bỏ lưu trữ ghi chú" : "Lưu trữ ghi chú"}
                  >
                    {note.isArchived ? (
                      <ArchiveRestore className="w-3.5 h-3.5" strokeWidth={1.7} />
                    ) : (
                      <Archive className="w-3.5 h-3.5" strokeWidth={1.7} />
                    )}
                  </button>
                </GlassTooltip>
              ) : null}
              {onSoftDelete ? (
                <GlassTooltip label="Chuyển vào Thùng rác">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect =
                        cardRef.current?.getBoundingClientRect() ??
                        e.currentTarget.getBoundingClientRect();
                      onSoftDelete(note, rect);
                    }}
                    className="w-6 h-6 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--coral-soft)]"
                    style={{ color: "var(--status-danger)" }}
                    aria-label="Chuyển ghi chú vào Thùng rác"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                  </button>
                </GlassTooltip>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </PaperTiltCard>
  );
}
