import { SUBJECT_COLORS, type Chapter, type Subject } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  FileText,
  FolderOpen,
  Pin,
  Plus,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { studaDb } from "../../lib/db/studa-db";
import { toggleReminderCompleted } from "../../lib/repositories/reminder-repo";
import { triggerOrigamiCelebration } from "../../lib/theme/skyward-helpers";
import { OrigamiPlaneCompanion } from "../skyward/OrigamiPlaneCompanion";
import { PaperTiltCard } from "../skyward/PaperTiltCard";
import { SkywardPageShell } from "../skyward/SkywardPageShell";

export interface SubjectOverviewViewProps {
  subject: Subject;
  chapters: Chapter[];
  activeChapter: Chapter | null;
  theme: "light" | "dark";
  focusMode: boolean;
  onCreateNote: () => void;
  onCreateChapter: () => void;
  onSelectChapter: (chapterId: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenDeadlines: () => void;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function SubjectOverviewView({
  subject,
  chapters,
  activeChapter,
  theme,
  focusMode,
  onCreateNote,
  onCreateChapter,
  onSelectChapter,
  onOpenNote,
  onOpenDeadlines,
}: SubjectOverviewViewProps) {
  const subjectColor = SUBJECT_COLORS[subject.colorToken] ?? SUBJECT_COLORS.cobalt;
  const surfaceBg =
    theme === "dark" ? "rgba(26, 31, 54, 0.88)" : "rgba(255, 255, 255, 0.9)";

  const data = useLiveQuery(async () => {
    const [notes, reminders] = await Promise.all([
      studaDb.notes
        .where("subjectId")
        .equals(subject.id)
        .filter((n) => !n.deletedAt)
        .toArray(),
      studaDb.reminders
        .where("subjectId")
        .equals(subject.id)
        .filter((r) => !r.deletedAt)
        .toArray(),
    ]);

    const sortedNotes = [...notes].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    const incompleteReminders = reminders
      .filter((r) => !r.isCompleted)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

    const chapterNoteCounts = new Map<string, number>();
    for (const n of notes) {
      if (n.chapterId) {
        chapterNoteCounts.set(n.chapterId, (chapterNoteCounts.get(n.chapterId) ?? 0) + 1);
      }
    }

    return {
      notes: sortedNotes,
      incompleteReminders,
      chapterNoteCounts,
    };
  }, [subject.id]);

  const notes = data?.notes ?? [];
  const incompleteReminders = data?.incompleteReminders ?? [];
  const chapterNoteCounts = data?.chapterNoteCounts ?? new Map<string, number>();

  const displayedNotes = activeChapter
    ? notes.filter((n) => n.chapterId === activeChapter.id).slice(0, 4)
    : notes.slice(0, 4);

  return (
    <SkywardPageShell theme={theme} focusMode={focusMode} maxWidthClass="max-w-[980px]">
      {/* Subject Hero Cover */}
      <section
        className="relative rounded-[16px] p-6 overflow-hidden"
        style={{
          backgroundColor: surfaceBg,
          border: "1px solid var(--border-subtle)",
          boxShadow: "var(--shadow-popover)",
        }}
      >
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ backgroundColor: subjectColor }}
          aria-hidden="true"
        />
        <OrigamiPlaneCompanion
          size={30}
          accent="coral"
          className="absolute top-4 right-5 hidden sm:inline-flex"
        />

        <div className="flex flex-col gap-3 max-w-[680px]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-mono-num font-semibold px-2.5 py-0.5 rounded-full"
              style={{
                backgroundColor: `${subjectColor}1A`,
                color: subjectColor,
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: subjectColor }}
              />
              {subject.code || "MÔN HỌC"}
            </span>
            {activeChapter ? (
              <span
                className="text-[12px] font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                / {activeChapter.title}
              </span>
            ) : null}
          </div>

          <h1
            className="text-[22px] md:text-[26px] font-bold tracking-[-0.02em] leading-snug"
            style={{ color: "var(--text-primary)" }}
          >
            {activeChapter ? activeChapter.title : subject.name}
          </h1>

          <div
            className="flex flex-wrap items-center gap-4 text-[13px] font-mono-num"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4" style={{ color: subjectColor }} strokeWidth={1.6} />
              {chapters.length} chương
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.6} />
              {notes.length} ghi chú
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" style={{ color: "var(--coral-punch)" }} strokeWidth={1.6} />
              {incompleteReminders.length} deadline
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Button variant="primary" onClick={onCreateNote}>
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              Ghi chú mới
            </Button>
            <Button variant="secondary" onClick={onCreateChapter}>
              <Plus className="w-4 h-4" strokeWidth={1.6} />
              Thêm chương
            </Button>
          </div>
        </div>
      </section>

      {/* Chapters 3D Shelf */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <BookOpen className="w-4 h-4" style={{ color: subjectColor }} strokeWidth={1.7} />
            Chương / Buổi học
          </h2>
          <button
            type="button"
            onClick={onCreateChapter}
            className="text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{ color: "var(--accent-primary)" }}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            Thêm chương
          </button>
        </div>

        {chapters.length === 0 ? (
          <div
            className="rounded-[14px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              backgroundColor: surfaceBg,
              border: "1px dashed var(--border-strong)",
            }}
          >
            <div>
              <div className="text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>
                Chưa có chương nào cho môn này
              </div>
              <p className="text-[12px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                Tạo chương hoặc buổi học để gom bài giảng, ảnh chụp bảng và slide PDF gọn gàng hơn.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={onCreateChapter}>
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Tạo chương đầu tiên
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {chapters.map((ch) => {
              const isSelected = activeChapter?.id === ch.id;
              const count = chapterNoteCounts.get(ch.id) ?? 0;
              return (
                <PaperTiltCard key={ch.id} maxTilt={4}>
                  <button
                    type="button"
                    onClick={() => onSelectChapter(ch.id)}
                    className="w-full h-full text-left rounded-[12px] p-4 flex flex-col gap-2 cursor-pointer"
                    style={{
                      backgroundColor: isSelected ? "var(--accent-soft)" : "var(--bg-surface)",
                      border: `1.5px solid ${isSelected ? subjectColor : "var(--border-subtle)"}`,
                      boxShadow: "var(--shadow-card)",
                    }}
                  >
                    <div className="text-[14px] font-bold line-clamp-2" style={{ color: "var(--text-primary)" }}>
                      {ch.title}
                    </div>
                    <div className="text-[12px] font-mono-num mt-auto" style={{ color: "var(--text-muted)" }}>
                      {count} ghi chú
                    </div>
                  </button>
                </PaperTiltCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Notes & Deadlines of this Subject */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-4">
        <section
          className="rounded-[14px] p-4 flex flex-col gap-3"
          style={{
            backgroundColor: surfaceBg,
            border: "1px solid var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <FileText className="w-4 h-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.7} />
              Ghi chú {activeChapter ? "của chương" : "của môn"}
            </h2>
            <button
              type="button"
              onClick={onCreateNote}
              className="text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{ color: "var(--accent-primary)" }}
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Viết mới
            </button>
          </div>

          {displayedNotes.length === 0 ? (
            <p className="text-[13px] py-4" style={{ color: "var(--text-muted)" }}>
              Chưa có ghi chú nào. Bấm “Ghi chú mới” để bắt đầu lưu bài giảng!
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {displayedNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onOpenNote(note.id)}
                  className="relative w-full text-left p-3 rounded-[10px] overflow-hidden cursor-pointer flex flex-col gap-1"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {note.isPinned ? <span className="paper-dog-ear" aria-hidden="true" /> : null}
                  <div className="flex items-center justify-between gap-2 pr-3">
                    <span className="text-[13px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                      {note.title || "Ghi chú chưa đặt tên"}
                    </span>
                    {note.isPinned ? (
                      <Pin className="w-3 h-3 shrink-0" style={{ color: "var(--coral-punch)" }} strokeWidth={1.75} />
                    ) : null}
                  </div>
                  <div className="text-[11px] font-mono-num" style={{ color: "var(--text-muted)" }}>
                    {formatShortDate(note.updatedAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section
          className="rounded-[14px] p-4 flex flex-col gap-3"
          style={{
            backgroundColor: surfaceBg,
            border: "1px solid var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
              <CalendarClock className="w-4 h-4" style={{ color: "var(--coral-punch)" }} strokeWidth={1.7} />
              Deadline của môn
            </h2>
            <button
              type="button"
              onClick={onOpenDeadlines}
              className="text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              style={{ color: "var(--accent-primary)" }}
            >
              Mở lịch nhắc
              <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
            </button>
          </div>

          {incompleteReminders.length === 0 ? (
            <p className="text-[13px] py-4" style={{ color: "var(--text-muted)" }}>
              Môn này chưa có deadline nào đang chờ.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {incompleteReminders.slice(0, 4).map((rem) => (
                <div
                  key={rem.id}
                  className="p-3 rounded-[10px] flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <button
                    type="button"
                    onClick={(event) => {
                      const rect = event.currentTarget.getBoundingClientRect();
                      triggerOrigamiCelebration(rect.left + rect.width / 2, rect.top + rect.height / 2);
                      void toggleReminderCompleted(rem.id);
                    }}
                    className="w-5 h-5 rounded-[6px] shrink-0 flex items-center justify-center cursor-pointer"
                    style={{ border: "1px solid var(--border-strong)" }}
                    aria-label="Đánh dấu hoàn thành"
                  >
                    <Check className="w-3 h-3 opacity-0" strokeWidth={2} />
                  </button>
                  <span className="flex-1 text-[13px] font-medium truncate" style={{ color: "var(--text-primary)" }}>
                    {rem.title}
                  </span>
                  <span className="text-[11px] font-mono-num shrink-0" style={{ color: "var(--text-muted)" }}>
                    {formatShortDate(rem.dueAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </SkywardPageShell>
  );
}
