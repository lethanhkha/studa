import { SUBJECT_COLORS } from "@studa/shared";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  FileText,
  Pin,
  Plus,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { toggleReminderCompleted } from "../../lib/repositories/reminder-repo";
import {
  getGreetingForKha,
  triggerOrigamiCelebration,
} from "../../lib/theme/skyward-helpers";
import { OrigamiPlaneCompanion } from "../skyward/OrigamiPlaneCompanion";
import { PaperTiltCard } from "../skyward/PaperTiltCard";
import { SkywardSceneLoader } from "../skyward/SkywardSceneLoader";
import { PomodoroWidget } from "./PomodoroWidget";
import { QuickStartTemplates } from "./QuickStartTemplates";
import type { QuickStartResult } from "./quick-start";
import { useHomeSummary } from "./useHomeSummary";

export interface StudyHomeViewProps {
  activeSemesterId: string | null;
  theme: "light" | "dark";
  focusMode: boolean;
  onOpenSearch: () => void;
  onCreateSemester: () => void;
  onCreateSubject: () => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenNote: (noteId: string) => void;
  onOpenDeadlines: () => void;
  onQuickStartCreated: (result: QuickStartResult) => void;
}

function formatDueShort(iso: string): string {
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

export function StudyHomeView({
  activeSemesterId,
  theme,
  focusMode,
  onOpenSearch,
  onCreateSemester,
  onCreateSubject,
  onOpenSubject,
  onOpenNote,
  onOpenDeadlines,
  onQuickStartCreated,
}: StudyHomeViewProps) {
  const summary = useHomeSummary(activeSemesterId);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const greeting = useMemo(() => getGreetingForKha(now), [now]);
  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(now),
    [now],
  );

  const hasSemesters = (summary?.semestersCount ?? 0) > 0;
  const subjects = summary?.subjects ?? [];
  const recentNotes = summary?.recentNotes ?? [];
  const upcomingReminders = summary?.upcomingReminders ?? [];

  return (
    <div className="relative w-full h-full overflow-y-auto skyward-sky-backdrop">
      {/* Full-area 3D Origami Sky Backdrop */}
      <div className="fixed md:sticky top-0 left-0 right-0 h-0 z-0 pointer-events-none">
        <div className="w-full h-[100vh] pointer-events-none">
          <SkywardSceneLoader variant="workspace" theme={theme} disabled={focusMode} />
        </div>
      </div>

      {/* Dotted paper sheen */}
      <div
        className="absolute inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(var(--dot-color) 1.25px, transparent 1.25px)",
          backgroundSize: "26px 26px",
          opacity: 0.45,
        }}
        aria-hidden="true"
      />

      {/* Foreground study cockpit */}
      <div className="relative z-10 max-w-[1040px] mx-auto px-5 py-6 md:px-8 md:py-8 flex flex-col gap-6">
        {/* Hero Bar */}
        <section
          className="rounded-[16px] p-5 md:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5"
          style={{
            backgroundColor: theme === "dark" ? "rgba(26, 31, 54, 0.86)" : "rgba(255, 255, 255, 0.88)",
            border: "1px solid var(--border-subtle)",
            boxShadow: "var(--shadow-popover)",
          }}
        >
          <div className="flex flex-col gap-2.5 max-w-[540px]">
            <div className="text-[12px] font-mono-num capitalize" style={{ color: "var(--text-muted)" }}>
              {dateLabel}
            </div>
            <h1
              className="text-[24px] md:text-[28px] font-bold tracking-[-0.025em] leading-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {greeting.greeting}
            </h1>
            <p className="text-[14px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              {greeting.subline}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {hasSemesters ? (
                <Button variant="primary" onClick={onCreateSubject}>
                  <Plus className="w-4 h-4" strokeWidth={1.75} />
                  Thêm môn học
                </Button>
              ) : (
                <Button variant="primary" onClick={onCreateSemester}>
                  <Plus className="w-4 h-4" strokeWidth={1.75} />
                  Tạo học kỳ mới
                </Button>
              )}
              <Button variant="secondary" onClick={onOpenSearch}>
                <Search className="w-4 h-4" strokeWidth={1.6} />
                Tìm nhanh
                <kbd className="font-mono-num text-[11px] opacity-70">Ctrl+K</kbd>
              </Button>
            </div>
          </div>

          <PomodoroWidget />
        </section>

        {/* Subject Shelf OR Quick-Start Templates */}
        {!hasSemesters ? (
          <QuickStartTemplates
            onTemplateCreated={onQuickStartCreated}
            onCreateCustomSemester={onCreateSemester}
          />
        ) : (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>
                Kệ sổ tay môn học
              </h2>
              <button
                type="button"
                onClick={onCreateSubject}
                className="text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{ color: "var(--accent-primary)" }}
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                Thêm môn
              </button>
            </div>

            {subjects.length === 0 ? (
              <div
                className="rounded-[14px] p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px dashed var(--border-strong)",
                }}
              >
                <div>
                  <h3 className="text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>
                    Học kỳ này chưa có môn học nào
                  </h3>
                  <p className="text-[12px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Thêm môn học đầu tiên để kệ sổ tay 3D sáng đèn nhé.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={onCreateSubject}>
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Thêm môn học đầu tiên
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {subjects.map((sub, idx) => {
                  const color = SUBJECT_COLORS[sub.colorToken] ?? SUBJECT_COLORS.cobalt;
                  return (
                    <PaperTiltCard key={sub.id} maxTilt={4.5} className="relative">
                      {idx === 0 ? (
                        <OrigamiPlaneCompanion
                          size={24}
                          accent="coral"
                          className="absolute -top-2.5 right-2 z-10"
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onOpenSubject(sub.id)}
                        className="w-full h-full text-left rounded-[14px] p-4 flex flex-col gap-3 cursor-pointer"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          border: "1px solid var(--border-subtle)",
                          boxShadow: "var(--shadow-card)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: `${color}1A`,
                              color,
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {sub.code || "MÔN"}
                          </span>
                          <BookOpen className="w-4 h-4" style={{ color }} strokeWidth={1.6} />
                        </div>
                        <div
                          className="text-[15px] font-bold leading-snug line-clamp-2"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {sub.name}
                        </div>
                        <div
                          className="flex items-center gap-3 text-[12px] font-mono-num mt-auto"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <span>{sub.chaptersCount} chương</span>
                          <span>•</span>
                          <span>{sub.notesCount} ghi chú</span>
                        </div>
                      </button>
                    </PaperTiltCard>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Recent Notes & Upcoming Deadlines */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-4">
          {/* Recent Notes */}
          <section
            className="rounded-[14px] p-4 flex flex-col gap-3"
            style={{
              backgroundColor: theme === "dark" ? "rgba(26, 31, 54, 0.88)" : "rgba(255, 255, 255, 0.9)",
              border: "1px solid var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                <FileText className="w-4 h-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.7} />
                Ghi chú gần đây
              </h2>
            </div>

            {recentNotes.length === 0 ? (
              <p className="text-[13px] py-4" style={{ color: "var(--text-muted)" }}>
                Chưa có ghi chú nào. Chọn một môn học hoặc bấm mẫu khởi tạo phía trên để bắt đầu viết.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {recentNotes.map((note) => {
                  const dot = SUBJECT_COLORS[note.subjectColor] ?? SUBJECT_COLORS.cobalt;
                  return (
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
                      <div className="flex items-center gap-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dot }} />
                        <span className="truncate">{note.subjectName}</span>
                        <span>•</span>
                        <span className="font-mono-num shrink-0">{formatDueShort(note.updatedAt)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Deadlines */}
          <section
            className="rounded-[14px] p-4 flex flex-col gap-3"
            style={{
              backgroundColor: theme === "dark" ? "rgba(26, 31, 54, 0.88)" : "rgba(255, 255, 255, 0.9)",
              border: "1px solid var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                <CalendarClock className="w-4 h-4" style={{ color: "var(--coral-punch)" }} strokeWidth={1.7} />
                Deadline &amp; Ôn tập sắp tới
              </h2>
              <button
                type="button"
                onClick={onOpenDeadlines}
                className="text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                style={{ color: "var(--accent-primary)" }}
              >
                Xem tất cả
                <ArrowRight className="w-3 h-3" strokeWidth={1.75} />
              </button>
            </div>

            {upcomingReminders.length === 0 ? (
              <p className="text-[13px] py-4" style={{ color: "var(--text-muted)" }}>
                Chưa có deadline sắp tới. Mọi thứ đang rất nhẹ nhàng!
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {upcomingReminders.map((rem) => {
                  const dot = SUBJECT_COLORS[rem.subjectColor] ?? SUBJECT_COLORS.cobalt;
                  const isOverdue = new Date(rem.dueAt).getTime() < now.getTime();
                  return (
                    <div
                      key={rem.id}
                      className="p-3 rounded-[10px] flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        border: `1px solid ${isOverdue ? "var(--status-danger)" : "var(--border-subtle)"}`,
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
                        style={{
                          border: "1px solid var(--border-strong)",
                          backgroundColor: "var(--bg-surface)",
                        }}
                        aria-label="Đánh dấu hoàn thành"
                      >
                        <Check className="w-3 h-3 opacity-0" strokeWidth={2} />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                          {rem.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dot }} />
                          <span className="truncate">{rem.subjectName}</span>
                        </div>
                      </div>
                      <span
                        className="text-[11px] font-mono-num shrink-0"
                        style={{ color: isOverdue ? "var(--status-danger)" : "var(--text-secondary)" }}
                      >
                        {formatDueShort(rem.dueAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
