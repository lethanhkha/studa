import { SUBJECT_COLORS, type Chapter, type Subject } from "@studa/shared";
import { Archive, FileText, FolderOpen, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { GlassSelect } from "../../components/ui/GlassSelect";
import { Skeleton } from "../../components/ui/Skeleton";
import {
  softDeleteNote,
  toggleNoteArchive,
  toggleNotePin,
} from "../../lib/repositories/note-repo";
import { triggerFlyToTrash } from "../skyward/OrigamiFxOverlay";
import { OrigamiPlaneCompanion } from "../skyward/OrigamiPlaneCompanion";
import { NoteCard } from "./NoteCard";
import { useArchivedNotesCount, useNotesList } from "./useNotes";

export interface NoteListPanelProps {
  subject: Subject | null;
  chapter: Chapter | null;
  chapters?: Chapter[];
  selectedNoteId: string | null;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenSubjectOverview?: () => void;
  onNoteDeleted?: (noteId: string) => void;
  quickSubjects?: Array<{ id: string; name: string; badge?: string }>;
  onQuickSelectSubject?: (subjectId: string) => void;
}

export function NoteListPanel({
  subject,
  chapter,
  chapters = [],
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onOpenSubjectOverview,
  onNoteDeleted,
  quickSubjects,
  onQuickSelectSubject,
}: NoteListPanelProps) {
  const [showArchivedNotes, setShowArchivedNotes] = useState(false);

  useEffect(() => {
    setShowArchivedNotes(false);
  }, [subject?.id]);

  const notes = useNotesList(subject?.id ?? null, chapter?.id ?? null, showArchivedNotes);
  const archivedCount = useArchivedNotesCount(subject?.id ?? null, chapter?.id ?? null);
  const chapterTitleMap = new Map(chapters.map((item) => [item.id, item.title]));

  const heading = chapter?.title ?? subject?.name ?? "Chưa chọn môn học";

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {quickSubjects && onQuickSelectSubject ? (
        <div
          className="px-4 pt-3 pb-2.5 shrink-0 flex flex-col gap-1.5"
          style={{ borderBottom: "1px solid var(--glass-border-subtle)" }}
        >
          <span
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Chuyển nhanh môn học
          </span>
          <GlassSelect
            value={subject?.id ?? ""}
            options={quickSubjects.map((item) => ({
              value: item.id,
              label: item.name,
              badge: item.badge,
            }))}
            onChange={onQuickSelectSubject}
            placeholder="Chọn môn học để xem ghi chú..."
            ariaLabel="Chọn nhanh môn học"
            className="w-full"
          />
        </div>
      ) : null}
      <div
        className="px-4 pt-4 pb-3 flex items-start justify-between gap-2 shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        {subject && onOpenSubjectOverview ? (
          <button
            type="button"
            onClick={onOpenSubjectOverview}
            className="min-w-0 text-left -ml-1.5 px-1.5 py-0.5 rounded-[8px] cursor-pointer transition-colors hover:bg-[var(--bg-elevated)] bg-transparent border-0"
            title="Quay về tổng quan môn học"
          >
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    SUBJECT_COLORS[subject.colorToken] ?? SUBJECT_COLORS.cobalt,
                }}
              />
              <div
                className="text-[11px] font-semibold uppercase tracking-wider truncate"
                style={{ color: "var(--text-muted)" }}
              >
                {subject.code ? subject.code : "Ghi chú"}
              </div>
            </div>
            <h2
              className="text-[14px] font-semibold truncate mt-0.5 hover:underline"
              style={{ color: "var(--text-primary)" }}
              title={`Quay về tổng quan ${heading}`}
            >
              {heading}
            </h2>
          </button>
        ) : (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {subject ? (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      SUBJECT_COLORS[subject.colorToken] ?? SUBJECT_COLORS.cobalt,
                  }}
                />
              ) : null}
              <div
                className="text-[11px] font-semibold uppercase tracking-wider truncate"
                style={{ color: "var(--text-muted)" }}
              >
                {subject?.code ? subject.code : "Ghi chú"}
              </div>
            </div>
            <h2
              className="text-[14px] font-semibold truncate mt-0.5"
              style={{ color: "var(--text-primary)" }}
              title={heading}
            >
              {heading}
            </h2>
          </div>
        )}
        <div className="relative shrink-0">
          {subject ? (
            <OrigamiPlaneCompanion
              size={20}
              accent="coral"
              className="absolute -top-2.5 -right-1.5 z-10"
            />
          ) : null}
          <Button
            size="sm"
            variant="primary"
            disabled={!subject}
            onClick={onCreateNote}
            aria-label="Tạo ghi chú mới"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            Ghi chú mới
          </Button>
        </div>
      </div>

      {subject && (archivedCount > 0 || showArchivedNotes) ? (
        <div
          className="px-3 py-2 flex items-center justify-between gap-2 shrink-0"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <button
            type="button"
            onClick={() => setShowArchivedNotes((prev) => !prev)}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer"
            style={{
              backgroundColor: showArchivedNotes ? "var(--coral-soft)" : "var(--bg-elevated)",
              color: showArchivedNotes ? "var(--coral-punch)" : "var(--text-secondary)",
              border: `1px solid ${showArchivedNotes ? "var(--coral-punch)" : "var(--border-subtle)"}`,
            }}
          >
            <Archive className="w-3 h-3" strokeWidth={1.7} />
            {showArchivedNotes
              ? `Đang hiện đã lưu trữ (${archivedCount})`
              : `Xem ghi chú đã lưu trữ (${archivedCount})`}
          </button>
        </div>
      ) : null}

      {!subject ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            icon={FolderOpen}
            title="Chưa chọn môn học"
            description={
              quickSubjects && onQuickSelectSubject
                ? "Chọn nhanh một môn học ở ô phía trên để xem và tạo ghi chú."
                : "Chọn một môn học hoặc chương ở cây bên trái để xem danh sách ghi chú."
            }
          />
        </div>
      ) : notes === undefined ? (
        <div className="p-3 flex flex-col gap-2" aria-label="Đang tải danh sách ghi chú">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : notes.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            icon={FileText}
            title={chapter ? "Chương này chưa có ghi chú" : "Môn học này chưa có ghi chú"}
            description="Bắt đầu ghi lại kiến thức bằng tiêu đề, checklist, code block hoặc công thức LaTeX."
            action={
              <Button size="sm" variant="primary" onClick={onCreateNote}>
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
                Tạo ghi chú mới
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              selected={note.id === selectedNoteId}
              chapterTitle={
                chapter ? null : note.chapterId ? chapterTitleMap.get(note.chapterId) : null
              }
              onSelect={onSelectNote}
              onTogglePin={(n) => void toggleNotePin(n.id)}
              onToggleArchive={(n) => void toggleNoteArchive(n.id)}
              onSoftDelete={(n, cardRect) => {
                triggerFlyToTrash(cardRect);
                void softDeleteNote(n.id).then(() => {
                  onNoteDeleted?.(n.id);
                });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
