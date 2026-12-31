import {
  SUBJECT_COLORS,
  type Chapter,
  type Subject,
  type SubjectColorToken,
} from "@studa/shared";
import {
  ChevronRight,
  FolderPlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/Button";
import { GlassTooltip } from "../../components/ui/GlassTooltip";
import { Skeleton } from "../../components/ui/Skeleton";
import { OrigamiPlaneCompanion } from "../skyward/OrigamiPlaneCompanion";
import type { SubjectWithChapters } from "./useHierarchy";

export interface SubjectTreeProps {
  tree: SubjectWithChapters[] | undefined;
  hasSemester: boolean;
  selectedSubjectId: string | null;
  selectedChapterId: string | null;
  onSelectSubject: (subjectId: string) => void;
  onSelectChapter: (subjectId: string, chapterId: string) => void;
  onCreateSubject: () => void;
  onEditSubject: (subject: Subject) => void;
  onDeleteSubject: (subject: Subject) => void;
  onCreateChapter: (subjectId: string) => void;
  onEditChapter: (chapter: Chapter) => void;
  onDeleteChapter: (chapter: Chapter) => void;
}

export function SubjectTree({
  tree,
  hasSemester,
  selectedSubjectId,
  selectedChapterId,
  onSelectSubject,
  onSelectChapter,
  onCreateSubject,
  onEditSubject,
  onDeleteSubject,
  onCreateChapter,
  onEditChapter,
  onDeleteChapter,
}: SubjectTreeProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const treeRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const prevTopRef = useRef<number | null>(null);
  const [planeState, setPlaneState] = useState<{ top: number; tilt: number; visible: boolean }>({
    top: 0,
    tilt: -6,
    visible: false,
  });

  useLayoutEffect(() => {
    if (!selectedSubjectId || !treeRef.current) {
      setPlaneState((prev) => ({ ...prev, visible: false }));
      return;
    }
    const rowEl = rowRefs.current[selectedSubjectId];
    if (!rowEl) {
      setPlaneState((prev) => ({ ...prev, visible: false }));
      return;
    }
    const nextTop = rowEl.offsetTop - 7;
    const prevTop = prevTopRef.current;
    const movingDown = prevTop !== null && nextTop > prevTop;
    const movingUp = prevTop !== null && nextTop < prevTop;
    prevTopRef.current = nextTop;

    const flightTilt = movingDown ? 24 : movingUp ? -28 : -6;
    setPlaneState({ top: nextTop, tilt: flightTilt, visible: true });

    if (movingDown || movingUp) {
      const timer = window.setTimeout(() => {
        setPlaneState((prev) => ({ ...prev, tilt: -6 }));
      }, 340);
      return () => window.clearTimeout(timer);
    }
  }, [selectedSubjectId, tree, expanded]);

  useEffect(() => {
    prevTopRef.current = null;
  }, [hasSemester]);

  function toggleExpand(subjectId: string) {
    setExpanded((prev) => ({ ...prev, [subjectId]: !(prev[subjectId] ?? true) }));
  }

  if (!hasSemester) {
    return (
      <div
        className="px-2.5 py-3 rounded-[6px] text-[13px]"
        style={{
          color: "var(--text-muted)",
          border: "1px dashed var(--border-subtle)",
        }}
      >
        Tạo học kỳ đầu tiên để bắt đầu thêm môn học.
      </div>
    );
  }

  if (tree === undefined) {
    return (
      <div className="flex flex-col gap-2 py-2">
        <Skeleton className="h-7 w-full" />
        <Skeleton className="h-7 w-5/6" />
        <Skeleton className="h-7 w-4/5" />
      </div>
    );
  }

  if (tree.length === 0) {
    return (
      <div
        className="px-3 py-4 rounded-[8px] flex flex-col items-start gap-2.5"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px dashed var(--border-subtle)",
        }}
      >
        <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
          Chưa có môn học nào trong học kỳ này.
        </p>
        <Button size="sm" variant="primary" onClick={onCreateSubject}>
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          Thêm môn học
        </Button>
      </div>
    );
  }

  return (
    <div ref={treeRef} className="relative flex flex-col gap-0.5">
      {/* Single persistent flying origami plane that glides to the active subject */}
      {planeState.visible ? (
        <div
          className="pointer-events-none absolute -right-1 z-20"
          style={{
            top: `${planeState.top}px`,
            transform: `rotate(${planeState.tilt}deg)`,
            transition:
              "top 420ms cubic-bezier(0.22, 1, 0.36, 1), transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          aria-hidden="true"
        >
          <OrigamiPlaneCompanion size={22} accent="blue" />
        </div>
      ) : null}

      {tree.map(({ subject, chapters }) => {
        const isExpanded = expanded[subject.id] ?? true;
        const isSubjectActive =
          selectedSubjectId === subject.id && selectedChapterId === null;
        const dotColor =
          SUBJECT_COLORS[subject.colorToken as SubjectColorToken] ??
          SUBJECT_COLORS.cobalt;

        return (
          <div
            key={subject.id}
            ref={(el) => {
              rowRefs.current[subject.id] = el;
            }}
            className="relative flex flex-col"
          >
            <div
              data-subject-id={subject.id}
              className="group flex items-center gap-1.5 px-2 h-9 rounded-[10px] cursor-pointer transition-all"
              style={{
                backgroundColor: isSubjectActive
                  ? "var(--accent-soft)"
                  : "transparent",
                color: isSubjectActive
                  ? "var(--accent-primary)"
                  : "var(--text-primary)",
                border: `1px solid ${isSubjectActive ? "var(--accent-primary)" : "transparent"}`,
              }}
            >
              <button
                type="button"
                onClick={() => toggleExpand(subject.id)}
                className="p-0.5 cursor-pointer shrink-0"
                style={{ color: "var(--text-muted)" }}
                aria-label={isExpanded ? "Thu gọn môn học" : "Mở rộng môn học"}
              >
                <ChevronRight
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    isExpanded ? "rotate-90" : "rotate-0"
                  }`}
                  strokeWidth={1.5}
                />
              </button>

              <button
                type="button"
                onClick={() => onSelectSubject(subject.id)}
                className="flex-1 min-w-0 flex items-center gap-2 text-left text-[13px] font-medium cursor-pointer"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="truncate">{subject.name}</span>
              </button>

              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                <GlassTooltip label="Thêm chương">
                  <button
                    type="button"
                    onClick={() => onCreateChapter(subject.id)}
                    className="p-1 rounded cursor-pointer"
                    style={{ color: "var(--text-muted)" }}
                    aria-label="Thêm chương"
                  >
                    <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </GlassTooltip>
                <GlassTooltip label="Sửa môn học">
                  <button
                    type="button"
                    onClick={() => onEditSubject(subject)}
                    className="p-1 rounded cursor-pointer"
                    style={{ color: "var(--text-muted)" }}
                    aria-label="Sửa môn học"
                  >
                    <Pencil className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </GlassTooltip>
                <GlassTooltip label="Chuyển vào Thùng rác">
                  <button
                    type="button"
                    onClick={() => onDeleteSubject(subject)}
                    className="p-1 rounded cursor-pointer"
                    style={{ color: "var(--status-danger)" }}
                    aria-label="Xóa môn học"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </GlassTooltip>
              </div>
            </div>

            <div className="motion-accordion" data-open={isExpanded}>
              <div className="motion-accordion-inner">
                <div className="pl-6 flex flex-col gap-0.5 mt-0.5">
                  {chapters.map((chapter) => {
                    const isActive = selectedChapterId === chapter.id;
                    return (
                      <div
                        key={chapter.id}
                        data-chapter-id={chapter.id}
                        className="group/ch flex items-center gap-1 h-8 px-2 rounded-[6px] transition-colors duration-150"
                        style={{
                          backgroundColor: isActive
                            ? "var(--accent-soft)"
                            : "transparent",
                          color: isActive
                            ? "var(--accent-primary)"
                            : "var(--text-secondary)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectChapter(subject.id, chapter.id)}
                          className="flex-1 min-w-0 text-left text-[13px] truncate cursor-pointer"
                          style={{ fontWeight: isActive ? 600 : 400 }}
                        >
                          {chapter.title}
                        </button>
                        <div className="hidden group-hover/ch:flex items-center gap-0.5 shrink-0">
                          <GlassTooltip label="Sửa chương">
                            <button
                              type="button"
                              onClick={() => onEditChapter(chapter)}
                              className="p-0.5 cursor-pointer"
                              style={{ color: "var(--text-muted)" }}
                              aria-label="Sửa chương"
                            >
                              <Pencil className="w-3 h-3" strokeWidth={1.5} />
                            </button>
                          </GlassTooltip>
                          <GlassTooltip label="Chuyển vào Thùng rác">
                            <button
                              type="button"
                              onClick={() => onDeleteChapter(chapter)}
                              className="p-0.5 cursor-pointer"
                              style={{ color: "var(--status-danger)" }}
                              aria-label="Xóa chương"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={1.5} />
                            </button>
                          </GlassTooltip>
                        </div>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => onCreateChapter(subject.id)}
                    className="h-7 px-2 flex items-center gap-1.5 text-[12px] cursor-pointer rounded-[6px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <Plus className="w-3 h-3" strokeWidth={1.5} />
                    Thêm chương
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
