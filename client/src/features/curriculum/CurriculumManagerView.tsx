import {
  SUBJECT_COLORS,
  type Semester,
  type Subject,
  type SubjectColorToken,
} from "@studa/shared";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  GripVertical,
  Layers,
  Pencil,
  Plus,
  Search,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import { type DragEvent, useEffect, useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { groupSemestersByAcademicYear } from "../../lib/curriculum/curriculum-helpers";
import {
  moveSubjectToSemester,
  updateSemester,
} from "../../lib/repositories/hierarchy-repo";
import { normalizeVietnamese } from "../../lib/search/vietnamese-search";
import { SkywardPageShell } from "../skyward/SkywardPageShell";
import { useAllSubjectsWithStats } from "../tree/useHierarchy";

export interface CurriculumManagerViewProps {
  semesters: Semester[];
  showArchived: boolean;
  onToggleShowArchived: () => void;
  theme: "light" | "dark";
  focusMode: boolean;
  onBack?: () => void;
  onCreateSemester: (preset?: {
    name?: string;
    insertAfterSemesterId?: string | null;
  }) => void;
  onEditSemester: (semester: Semester) => void;
  onDeleteSemester: (semester: Semester) => void;
  onCreateSubject: (semesterId: string) => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onOpenSubject: (semesterId: string, subjectId: string) => void;
}

export function CurriculumManagerView({
  semesters,
  showArchived,
  onToggleShowArchived,
  theme,
  focusMode,
  onBack,
  onCreateSemester,
  onEditSemester,
  onDeleteSemester,
  onCreateSubject,
  onEditSubject,
  onDeleteSubject,
  onOpenSubject,
}: CurriculumManagerViewProps) {
  const stats = useAllSubjectsWithStats();
  const [query, setQuery] = useState("");
  const [draggedSubjectId, setDraggedSubjectId] = useState<string | null>(null);
  const [dropSemesterId, setDropSemesterId] = useState<string | null>(null);
  const [dropTargetSubjectId, setDropTargetSubjectId] = useState<string | null>(null);
  const [recentlyMovedId, setRecentlyMovedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!recentlyMovedId) return;
    const timer = window.setTimeout(() => setRecentlyMovedId(null), 650);
    return () => window.clearTimeout(timer);
  }, [recentlyMovedId]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3600);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const yearGroups = useMemo(
    () => groupSemestersByAcademicYear(semesters),
    [semesters],
  );

  const normalizedQuery = useMemo(() => normalizeVietnamese(query.trim()), [query]);

  const subjectsBySemester = useMemo(() => {
    const map = new Map<string, Subject[]>();
    const allSubjects = stats?.subjects ?? [];
    for (const sub of allSubjects) {
      if (normalizedQuery) {
        const hay = normalizeVietnamese(`${sub.name} ${sub.code}`);
        if (!hay.includes(normalizedQuery)) continue;
      }
      const list = map.get(sub.semesterId) ?? [];
      list.push(sub);
      map.set(sub.semesterId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return map;
  }, [stats?.subjects, normalizedQuery]);

  const totalSubjects = useMemo(() => {
    const visibleIds = new Set(semesters.map((s) => s.id));
    return (stats?.subjects ?? []).filter((s) => visibleIds.has(s.semesterId)).length;
  }, [semesters, stats?.subjects]);

  const currentSemester = useMemo(
    () => semesters.find((s) => s.isCurrent) ?? null,
    [semesters],
  );

  async function handleMoveSubject(
    subjectId: string,
    targetSemesterId: string,
    targetIndex?: number,
  ) {
    const subject = stats?.subjects.find((s) => s.id === subjectId);
    const targetSemester = semesters.find((s) => s.id === targetSemesterId);
    if (!subject || !targetSemester) return;

    const sameSemester = subject.semesterId === targetSemesterId;
    if (sameSemester && targetIndex === undefined) return;

    await moveSubjectToSemester(subjectId, targetSemesterId, targetIndex);
    setRecentlyMovedId(subjectId);
    if (sameSemester) {
      setFeedback(`Đã sắp xếp lại "${subject.name}" trong ${targetSemester.name}.`);
    } else {
      setFeedback(
        `Đã chuyển "${subject.name}" sang ${targetSemester.name} — toàn bộ chương & ghi chú được giữ nguyên.`,
      );
    }
  }

  function handleDragStart(event: DragEvent<HTMLDivElement>, subjectId: string) {
    event.dataTransfer.setData("text/plain", subjectId);
    event.dataTransfer.effectAllowed = "move";
    setDraggedSubjectId(subjectId);
  }

  function handleDragEnd() {
    setDraggedSubjectId(null);
    setDropSemesterId(null);
    setDropTargetSubjectId(null);
  }

  function handleSemesterDragOver(event: DragEvent<HTMLDivElement>, semesterId: string) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dropSemesterId !== semesterId) {
      setDropSemesterId(semesterId);
    }
  }

  function handleSemesterDrop(event: DragEvent<HTMLDivElement>, semesterId: string) {
    event.preventDefault();
    const subjectId = event.dataTransfer.getData("text/plain") || draggedSubjectId;
    setDraggedSubjectId(null);
    setDropSemesterId(null);
    setDropTargetSubjectId(null);
    if (!subjectId) return;
    void handleMoveSubject(subjectId, semesterId);
  }

  function handleSubjectDragOver(
    event: DragEvent<HTMLDivElement>,
    semesterId: string,
    targetSubjectId: string,
  ) {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setDropSemesterId(semesterId);
    setDropTargetSubjectId(targetSubjectId);
  }

  function handleSubjectDrop(
    event: DragEvent<HTMLDivElement>,
    semesterId: string,
    targetIndex: number,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const subjectId = event.dataTransfer.getData("text/plain") || draggedSubjectId;
    setDraggedSubjectId(null);
    setDropSemesterId(null);
    setDropTargetSubjectId(null);
    if (!subjectId) return;
    void handleMoveSubject(subjectId, semesterId, targetIndex);
  }

  return (
    <SkywardPageShell theme={theme} focusMode={focusMode} maxWidthClass="max-w-[1260px]">
      {/* Header Card */}
      <header className="skyward-glass-panel rounded-[20px] p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="self-start inline-flex items-center gap-1.5 text-[12px] font-semibold mb-1 cursor-pointer bg-transparent border-0 p-0"
                style={{ color: "var(--accent-primary)" }}
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
                Quay lại danh sách môn
              </button>
            ) : null}
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--accent-primary)" }}
            >
              <Layers className="w-3.5 h-3.5" strokeWidth={2} />
              Chương trình khung
            </div>
            <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight">
              Quản lý Học kỳ &amp; Môn học
            </h1>
            <p className="text-[13px] md:text-[14px]" style={{ color: "var(--text-secondary)" }}>
              Kéo thả môn học giữa các học kỳ hoặc thêm <strong>HK3 (Hè)</strong> cho từng năm học.
              Mọi chương, ghi chú và deadline đều được giữ nguyên khi di chuyển.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <Button
              variant="primary"
              onClick={() => onCreateSemester()}
            >
              <Plus className="w-4 h-4" strokeWidth={1.8} />
              Thêm học kỳ
            </Button>
          </div>
        </div>

        {/* Summary pills + toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2 flex-wrap text-[12px] font-semibold">
            <span
              className="px-2.5 py-1 rounded-full font-mono-num"
              style={{
                backgroundColor: "var(--glass-control-bg)",
                color: "var(--text-secondary)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            >
              {yearGroups.length} năm học
            </span>
            <span
              className="px-2.5 py-1 rounded-full font-mono-num"
              style={{
                backgroundColor: "var(--glass-control-bg)",
                color: "var(--text-secondary)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            >
              {semesters.length} học kỳ
            </span>
            <span
              className="px-2.5 py-1 rounded-full font-mono-num"
              style={{
                backgroundColor: "var(--glass-control-bg)",
                color: "var(--text-secondary)",
                border: "1px solid var(--glass-border-subtle)",
              }}
            >
              {totalSubjects} môn học
            </span>
            {currentSemester ? (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  color: "var(--accent-primary)",
                }}
              >
                <Star className="w-3 h-3 fill-current" strokeWidth={1.8} />
                Hiện tại: {currentSemester.name}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative flex-1 min-w-[210px] md:w-[260px]">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: "var(--text-muted)" }}
                strokeWidth={1.6}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lọc tên hoặc mã môn học..."
                className="w-full h-9 pl-9 pr-3 rounded-[10px] text-[13px] outline-none"
                style={{
                  backgroundColor: "var(--glass-control-bg)",
                  border: "1px solid var(--glass-border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <button
              type="button"
              onClick={onToggleShowArchived}
              className="h-9 px-3 rounded-[10px] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: showArchived ? "var(--accent-soft)" : "var(--glass-control-bg)",
                color: showArchived ? "var(--accent-primary)" : "var(--text-secondary)",
                border: `1px solid ${showArchived ? "var(--accent-primary)" : "var(--glass-border-subtle)"}`,
              }}
            >
              {showArchived ? "Đang hiện kỳ lưu trữ" : "Hiện kỳ lưu trữ"}
            </button>
          </div>
        </div>
      </header>

      {/* Inline Move Feedback */}
      {feedback ? (
        <div
          role="status"
          className="px-4 py-2.5 rounded-[12px] flex items-center gap-2 text-[13px] font-medium"
          style={{
            backgroundColor: "var(--accent-soft)",
            color: "var(--accent-primary)",
            border: "1px solid var(--accent-primary)",
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>{feedback}</span>
        </div>
      ) : null}

      {/* Empty State */}
      {yearGroups.length === 0 ? (
        <div className="skyward-glass-panel rounded-[20px] p-10 flex flex-col items-center justify-center text-center gap-3">
          <BookOpen className="w-10 h-10" style={{ color: "var(--accent-primary)" }} strokeWidth={1.5} />
          <h2 className="text-[18px] font-bold">Chưa có học kỳ nào</h2>
          <p className="text-[13px] max-w-[380px]" style={{ color: "var(--text-secondary)" }}>
            Tạo học kỳ đầu tiên để bắt đầu sắp xếp chương trình khung và kéo thả môn học.
          </p>
          <Button variant="primary" onClick={() => onCreateSemester()}>
            <Plus className="w-4 h-4" strokeWidth={1.8} />
            Tạo học kỳ đầu tiên
          </Button>
        </div>
      ) : (
        /* Academic Year Groups */
        <div className="flex flex-col gap-5 pb-8">
          {yearGroups.map((group) => {
            const yearSubjectCount = group.semesters.reduce(
              (acc, item) => acc + (subjectsBySemester.get(item.semester.id)?.length ?? 0),
              0,
            );
            const gridColsClass =
              group.semesters.length >= 3
                ? "grid-cols-1 lg:grid-cols-2 xl:grid-cols-3"
                : "grid-cols-1 lg:grid-cols-2";

            return (
              <section
                key={group.key}
                className="skyward-glass-panel rounded-[20px] p-4 md:p-5 flex flex-col gap-4"
              >
                {/* Year Header */}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="px-3 py-1 rounded-full text-[13px] font-bold"
                      style={{
                        backgroundColor: "var(--accent-soft)",
                        color: "var(--accent-primary)",
                      }}
                    >
                      {group.label}
                    </span>
                    <span className="text-[12px] font-mono-num" style={{ color: "var(--text-muted)" }}>
                      {group.semesters.length} học kỳ · {yearSubjectCount} môn
                    </span>
                  </div>

                  {!group.hasSummerSemester && group.yearNumber !== null ? (
                    <button
                      type="button"
                      onClick={() =>
                        onCreateSemester({
                          name: group.suggestedSummerName,
                          insertAfterSemesterId: group.insertAfterSemesterId,
                        })
                      }
                      className="h-8 px-3 rounded-[10px] inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer"
                      style={{
                        backgroundColor: "var(--coral-soft)",
                        color: "var(--coral-punch)",
                        border: "1px dashed var(--coral-punch)",
                      }}
                    >
                      <Sun className="w-3.5 h-3.5" strokeWidth={1.8} />
                      Thêm HK3 (Hè)
                    </button>
                  ) : null}
                </div>

                {/* Semesters Grid inside Academic Year */}
                <div className={`grid ${gridColsClass} gap-4`}>
                  {group.semesters.map(({ semester, isSummer }) => {
                    const semSubjects = subjectsBySemester.get(semester.id) ?? [];
                    const isDropActive = dropSemesterId === semester.id;

                    return (
                      <div
                        key={semester.id}
                        onDragOver={(e) => handleSemesterDragOver(e, semester.id)}
                        onDragLeave={() => {
                          if (dropSemesterId === semester.id) setDropSemesterId(null);
                        }}
                        onDrop={(e) => handleSemesterDrop(e, semester.id)}
                        className={`rounded-[16px] p-3.5 flex flex-col gap-3 transition-all duration-200 ${
                          isDropActive ? "scale-[1.01]" : ""
                        }`}
                        style={{
                          backgroundColor: isDropActive
                            ? "var(--glass-card-active-bg)"
                            : "var(--glass-card-bg)",
                          border: isDropActive
                            ? "2px dashed var(--accent-primary)"
                            : semester.isCurrent
                              ? "1.5px solid var(--accent-primary)"
                              : "1px solid var(--glass-border-subtle)",
                        }}
                      >
                        {/* Semester Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-[15px] font-bold truncate">
                                {semester.name}
                              </h3>
                              {isSummer ? (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                                  style={{
                                    backgroundColor: "var(--coral-soft)",
                                    color: "var(--coral-punch)",
                                  }}
                                >
                                  <Sun className="w-2.5 h-2.5" strokeWidth={2} />
                                  Hè · HK3
                                </span>
                              ) : null}
                              {semester.isArchived ? (
                                <span
                                  className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                                  style={{
                                    backgroundColor: "var(--bg-elevated)",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  Lưu trữ
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className="text-[11px] font-mono-num"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {semSubjects.length} môn học
                              </span>
                              {semester.isCurrent ? (
                                <span
                                  className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] font-semibold"
                                  style={{
                                    backgroundColor: "var(--accent-soft)",
                                    color: "var(--accent-primary)",
                                    border: "1px solid var(--accent-primary)",
                                  }}
                                >
                                  <Star className="w-3 h-3 fill-current" strokeWidth={1.9} />
                                  Hiện tại
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void updateSemester(semester.id, { isCurrent: true })}
                                  className="inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11px] font-semibold cursor-pointer transition-transform active:scale-[0.98]"
                                  style={{
                                    backgroundColor: "var(--coral-soft)",
                                    color: "var(--coral-punch)",
                                    border: "1px solid var(--coral-punch)",
                                  }}
                                  title="Đặt làm học kỳ hiện tại"
                                >
                                  <Star className="w-3 h-3" strokeWidth={2} />
                                  Đặt hiện tại
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Semester Actions */}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onCreateSubject(semester.id)}
                              className="p-1.5 rounded-[7px] cursor-pointer"
                              style={{ color: "var(--accent-primary)" }}
                              title="Thêm môn vào học kỳ này"
                              aria-label={`Thêm môn vào ${semester.name}`}
                            >
                              <Plus className="w-4 h-4" strokeWidth={1.8} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditSemester(semester)}
                              className="p-1.5 rounded-[7px] cursor-pointer"
                              style={{ color: "var(--text-muted)" }}
                              title="Sửa tên học kỳ"
                              aria-label={`Sửa ${semester.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void updateSemester(semester.id, {
                                  isArchived: !semester.isArchived,
                                })
                              }
                              className="p-1.5 rounded-[7px] cursor-pointer"
                              style={{ color: "var(--text-muted)" }}
                              title={semester.isArchived ? "Bỏ lưu trữ" : "Lưu trữ học kỳ"}
                              aria-label={semester.isArchived ? "Bỏ lưu trữ học kỳ" : "Lưu trữ học kỳ"}
                            >
                              {semester.isArchived ? (
                                <ArchiveRestore className="w-3.5 h-3.5" strokeWidth={1.6} />
                              ) : (
                                <Archive className="w-3.5 h-3.5" strokeWidth={1.6} />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSemester(semester)}
                              className="p-1.5 rounded-[7px] cursor-pointer"
                              style={{ color: "var(--status-danger)" }}
                              title="Chuyển học kỳ vào thùng rác"
                              aria-label={`Xóa ${semester.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                            </button>
                          </div>
                        </div>

                        {/* Subject List / Drop Zone */}
                        <div className="flex flex-col gap-2 min-h-[72px]">
                          {semSubjects.length === 0 ? (
                            <div
                              className="flex-1 rounded-[12px] p-4 flex flex-col items-center justify-center text-center gap-1.5"
                              style={{
                                border: "1px dashed var(--border-subtle)",
                                color: "var(--text-muted)",
                              }}
                            >
                              <span className="text-[12px]">
                                {isDropActive
                                  ? "Thả môn học vào đây!"
                                  : normalizedQuery
                                    ? "Không có môn khớp từ khóa"
                                    : "Chưa có môn học — kéo thả môn vào đây hoặc bấm +"}
                              </span>
                            </div>
                          ) : (
                            semSubjects.map((subject, idx) => {
                              const color =
                                SUBJECT_COLORS[subject.colorToken as SubjectColorToken] ??
                                SUBJECT_COLORS.cobalt;
                              const chCount = stats?.chapterCounts[subject.id] ?? 0;
                              const noteCount = stats?.noteCounts[subject.id] ?? 0;
                              const isDragging = draggedSubjectId === subject.id;
                              const isTargetBefore =
                                dropTargetSubjectId === subject.id && !isDragging;

                              return (
                                <div
                                  key={subject.id}
                                  draggable
                                  onDragStart={(e) => handleDragStart(e, subject.id)}
                                  onDragEnd={handleDragEnd}
                                  onDragOver={(e) =>
                                    handleSubjectDragOver(e, semester.id, subject.id)
                                  }
                                  onDrop={(e) => handleSubjectDrop(e, semester.id, idx)}
                                  className={`rounded-[12px] p-2.5 flex flex-col gap-2 transition-all cursor-grab active:cursor-grabbing ${
                                    recentlyMovedId === subject.id ? "motion-drop-flash" : ""
                                  }`}
                                  style={{
                                    backgroundColor: "var(--glass-control-bg)",
                                    border: isTargetBefore
                                      ? "1.5px solid var(--accent-primary)"
                                      : "1px solid var(--glass-border-subtle)",
                                    opacity: isDragging ? 0.45 : 1,
                                  }}
                                >
                                  <div className="flex items-start gap-2">
                                    <GripVertical
                                      className="w-4 h-4 mt-0.5 shrink-0"
                                      style={{ color: "var(--text-muted)" }}
                                      strokeWidth={1.6}
                                    />
                                    <span
                                      className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                                      style={{ backgroundColor: color }}
                                      aria-hidden="true"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => onOpenSubject(semester.id, subject.id)}
                                        className="text-left text-[13px] font-semibold leading-snug hover:underline cursor-pointer bg-transparent border-0 p-0 w-full"
                                        style={{ color: "var(--text-primary)" }}
                                      >
                                        {subject.name}
                                      </button>
                                      <div className="flex items-center gap-2 flex-wrap mt-1">
                                        {subject.code ? (
                                          <span
                                            className="px-1.5 py-0.5 rounded-[5px] text-[10px] font-mono-num font-semibold"
                                            style={{
                                              backgroundColor: "var(--bg-surface)",
                                              color: "var(--text-secondary)",
                                            }}
                                          >
                                            {subject.code}
                                          </span>
                                        ) : null}
                                        <span
                                          className="inline-flex items-center gap-1 text-[11px] font-mono-num"
                                          style={{ color: "var(--text-muted)" }}
                                        >
                                          <Layers className="w-3 h-3" strokeWidth={1.5} />
                                          {chCount}
                                        </span>
                                        <span
                                          className="inline-flex items-center gap-1 text-[11px] font-mono-num"
                                          style={{ color: "var(--text-muted)" }}
                                        >
                                          <FileText className="w-3 h-3" strokeWidth={1.5} />
                                          {noteCount}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => onEditSubject(subject)}
                                        className="p-1 rounded-[6px] cursor-pointer"
                                        style={{ color: "var(--text-muted)" }}
                                        title="Sửa môn học"
                                        aria-label={`Sửa ${subject.name}`}
                                      >
                                        <Pencil className="w-3 h-3" strokeWidth={1.6} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteSubject(subject)}
                                        className="p-1 rounded-[6px] cursor-pointer"
                                        style={{ color: "var(--status-danger)" }}
                                        title="Chuyển vào thùng rác"
                                        aria-label={`Xóa ${subject.name}`}
                                      >
                                        <Trash2 className="w-3 h-3" strokeWidth={1.6} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Mobile / Keyboard Quick-Move Dropdown */}
                                  <div className="flex items-center gap-1.5 pl-6">
                                    <ArrowRightLeft
                                      className="w-3 h-3 shrink-0"
                                      style={{ color: "var(--text-muted)" }}
                                      strokeWidth={1.6}
                                    />
                                    <select
                                      aria-label={`Chuyển ${subject.name} sang học kỳ khác`}
                                      value={subject.semesterId}
                                      onChange={(e) => {
                                        const nextSemId = e.target.value;
                                        if (nextSemId && nextSemId !== subject.semesterId) {
                                          void handleMoveSubject(subject.id, nextSemId);
                                        }
                                      }}
                                      className="h-7 flex-1 min-w-0 px-2 rounded-[7px] text-[11px] font-medium outline-none cursor-pointer"
                                      style={{
                                        backgroundColor: "var(--bg-surface)",
                                        border: "1px solid var(--border-subtle)",
                                        color: "var(--text-secondary)",
                                      }}
                                    >
                                      {semesters.map((opt) => (
                                        <option key={opt.id} value={opt.id}>
                                          {opt.id === subject.semesterId
                                            ? `Đang ở: ${opt.name}`
                                            : `Chuyển → ${opt.name}`}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                              );
                            })
                          )}
                          {isDropActive && semSubjects.length > 0 ? (
                            <div
                              className="h-8 rounded-[10px] flex items-center justify-center text-[11px] font-semibold"
                              style={{
                                border: "1px dashed var(--accent-primary)",
                                color: "var(--accent-primary)",
                              }}
                            >
                              Thả vào cuối {semester.name}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </SkywardPageShell>
  );
}
