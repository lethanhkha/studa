import type { Chapter, Note } from "@studa/shared";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import katex from "katex";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Check,
  Download,
  FileText,
  FolderInput,
  LoaderCircle,
  Pin,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  AttachmentPreviewModal,
  type AttachmentPreviewState,
} from "../attachments/AttachmentPreviewModal";
import { AttachmentToolbarButton } from "../attachments/AttachmentToolbarButton";
import { ImageCardNode } from "../attachments/ImageCardNode";
import { PdfChipNode } from "../attachments/PdfChipNode";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { createStudyEditorExtensions } from "../../lib/editor/create-extensions";
import { extractPlainText } from "../../lib/editor/extract-plain-text";
import {
  moveNote,
  slugifyTag,
  softDeleteNote,
  toggleNoteArchive,
  toggleNotePin,
  updateNote,
} from "../../lib/repositories/note-repo";
import { createReminder } from "../../lib/repositories/reminder-repo";
import { SkywardSceneLoader } from "../skyward/SkywardSceneLoader";
import { ConflictBanner } from "./ConflictBanner";
import { EditorToolbar, type MathMode } from "./EditorToolbar";
import { TagInput } from "./TagInput";
import { useNoteById, useNoteEditor } from "./useNotes";

export interface NoteEditorProps {
  noteId: string;
  subjectName: string;
  chapters: Chapter[];
  theme?: "light" | "dark";
  focusMode?: boolean;
  onBack?: () => void;
  onDeleted?: () => void;
  onOpenSubjectOverview?: () => void;
  onOpenChapterOverview?: (chapterId: string) => void;
  onOpenConflictSource?: (noteId: string) => void;
  allSubjects?: Array<{ id: string; name: string; semesterName: string }>;
  onMovedToSubject?: (targetSubjectId: string, noteId: string) => void;
  extraToolbarActions?: ReactNode;
}

interface MathDialogState {
  mode: MathMode;
  latex: string;
  editingPos: number | null;
}

const DEFAULT_TITLE = "Ghi chú chưa đặt tên";

export function NoteEditor(props: NoteEditorProps) {
  const note = useNoteById(props.noteId);

  if (note === undefined) {
    return (
      <div
        className="flex-1 min-h-0 h-full flex flex-col"
        style={{ backgroundColor: "var(--bg-surface)" }}
        aria-label="Đang tải ghi chú"
      >
        <div
          className="h-12 shrink-0 flex items-center px-4"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <Skeleton className="h-4 w-48" />
        </div>
        <div className="w-full max-w-[720px] mx-auto px-4 py-6 flex flex-col gap-3">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (note === null) {
    return (
      <div
        className="flex-1 min-h-0 h-full flex flex-col items-center justify-center"
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        <EmptyState
          icon={FileText}
          title="Không tìm thấy ghi chú"
          description="Ghi chú này có thể đã bị chuyển vào Thùng rác hoặc không còn tồn tại."
        />
      </div>
    );
  }

  return <NoteEditorInner key={note.id} {...props} note={note} />;
}

function defaultTomorrowLocalInput(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function NoteEditorInner({
  note,
  subjectName,
  chapters,
  theme = "dark",
  focusMode = false,
  onBack,
  onDeleted,
  onOpenSubjectOverview,
  onOpenChapterOverview,
  onOpenConflictSource,
  allSubjects,
  onMovedToSubject,
  extraToolbarActions,
}: NoteEditorProps & { note: Note }) {
  const { saveStatus, scheduleSave, flushSave } = useNoteEditor(note.id);
  const [title, setTitle] = useState(note.title);
  const [mathDialog, setMathDialog] = useState<MathDialogState | null>(null);
  const [previewAttachment, setPreviewAttachment] =
    useState<AttachmentPreviewState | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDueAt, setReminderDueAt] = useState(defaultTomorrowLocalInput);
  const [reminderSaved, setReminderSaved] = useState(false);

  const [moveOpen, setMoveOpen] = useState(false);
  const [targetSubjectId, setTargetSubjectId] = useState(note.subjectId);

  const wordCount = useMemo(() => {
    const trimmed = note.contentText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [note.contentText]);

  const updatedLabel = useMemo(() => {
    const d = new Date(note.updatedAt);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  }, [note.updatedAt]);

  function handleExportMarkdown() {
    const safeName = slugifyTag(title || note.title) || "ghi-chu-studa";
    const md = `# ${title.trim() || DEFAULT_TITLE}\n\n${note.contentText}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleQuickReminderSubmit(e: FormEvent) {
    e.preventDefault();
    if (!reminderTitle.trim() || !reminderDueAt) return;
    await createReminder({
      subjectId: note.subjectId,
      noteId: note.id,
      title: reminderTitle.trim(),
      kind: "review",
      priority: "medium",
      dueAt: new Date(reminderDueAt).toISOString(),
      notifyBeforeMinutes: 60,
    });
    setReminderOpen(false);
    setReminderSaved(true);
    window.setTimeout(() => setReminderSaved(false), 3000);
  }

  async function handleMoveSubjectSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targetSubjectId || targetSubjectId === note.subjectId) {
      setMoveOpen(false);
      return;
    }
    await flushSave();
    await moveNote(note.id, { subjectId: targetSubjectId, chapterId: null });
    setMoveOpen(false);
    onMovedToSubject?.(targetSubjectId, note.id);
  }

  const handleEditMath = useCallback((pos: number, latex: string, displayMode: boolean) => {
    setMathDialog({
      mode: displayMode ? "block" : "inline",
      latex,
      editingPos: pos,
    });
  }, []);

  const handlePreviewAttachment = useCallback(
    (attachmentId: string, kind: "image" | "pdf", originalName: string) => {
      setPreviewAttachment({ attachmentId, kind, originalName });
    },
    [],
  );

  const editor = useEditor({
    extensions: createStudyEditorExtensions({
      placeholder:
        "Bắt đầu viết ghi chú... Dùng # cho tiêu đề, - [ ] cho checklist, $$...$$ cho công thức.",
      onEditMath: handleEditMath,
      extraExtensions: [
        ImageCardNode.configure({ onPreview: handlePreviewAttachment }),
        PdfChipNode.configure({ onPreview: handlePreviewAttachment }),
      ],
    }),
    content: note.contentJson as unknown as JSONContent,
    immediatelyRender: true,
    editorProps: {
      attributes: {
        class: "focus:outline-none",
        "aria-label": "Nội dung ghi chú",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const json = currentEditor.getJSON();
      scheduleSave({
        contentJson: json as unknown as Record<string, unknown>,
        contentText: extractPlainText(json),
      });
    },
  });

  const activeChapter = chapters.find((chapter) => chapter.id === note.chapterId) ?? null;
  const chapterValue =
    note.chapterId && chapters.some((chapter) => chapter.id === note.chapterId)
      ? note.chapterId
      : "";

  const isEditingExistingMath = mathDialog !== null && mathDialog.editingPos !== null;

  const mathPreviewHtml = useMemo(() => {
    if (!mathDialog || !mathDialog.latex.trim()) {
      return "";
    }
    return katex.renderToString(mathDialog.latex, {
      throwOnError: false,
      displayMode: mathDialog.mode === "block",
    });
  }, [mathDialog]);

  function openInsertMath(mode: MathMode) {
    setMathDialog({ mode, latex: "", editingPos: null });
  }

  function handleMathSubmit() {
    if (!mathDialog || !editor) return;
    const latex = mathDialog.latex.trim();
    if (!latex) return;

    if (mathDialog.editingPos !== null) {
      const pos = mathDialog.editingPos;
      editor
        .chain()
        .focus()
        .command(({ tr }) => {
          const node = tr.doc.nodeAt(pos);
          if (!node) return false;
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, latex });
          return true;
        })
        .run();
    } else if (mathDialog.mode === "block") {
      editor.chain().focus().insertContent({ type: "mathBlock", attrs: { latex } }).run();
    } else {
      editor.chain().focus().insertContent({ type: "mathInline", attrs: { latex } }).run();
    }
    setMathDialog(null);
  }

  async function handleSoftDelete() {
    await flushSave();
    await softDeleteNote(note.id);
    onDeleted?.();
  }

  function handleTitleBlur() {
    if (!title.trim()) {
      setTitle(DEFAULT_TITLE);
      scheduleSave({ title: DEFAULT_TITLE });
    }
    void flushSave();
  }

  const saveLabel =
    saveStatus === "saving" ? "Đang lưu..." : saveStatus === "saved" ? "Đã lưu" : "Sẵn sàng";
  const saveColor =
    saveStatus === "saved"
      ? "var(--status-success)"
      : saveStatus === "saving"
        ? "var(--status-warning)"
        : "var(--text-muted)";

  return (
    <div
      className="flex-1 min-h-0 h-full flex flex-col"
      style={{ backgroundColor: "var(--bg-surface)" }}
    >
      {/* Top bar */}
      <div
        className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between px-3 md:px-5 py-2 md:h-12 shrink-0"
        style={{ borderBottom: "1px solid var(--border-subtle)" }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="md:hidden w-8 h-8 -ml-1 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
              style={{ color: "var(--text-secondary)" }}
              aria-label="Quay lại danh sách ghi chú"
              title="Quay lại"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            </button>
          ) : null}
          <BookOpen
            className="w-3.5 h-3.5 shrink-0"
            strokeWidth={1.5}
            style={{ color: "var(--text-muted)" }}
          />
          <div
            className="flex items-center gap-1.5 min-w-0 text-[12px]"
            style={{ color: "var(--text-muted)" }}
          >
            {onOpenSubjectOverview ? (
              <button
                type="button"
                onClick={onOpenSubjectOverview}
                className="truncate hover:underline cursor-pointer bg-transparent border-0 p-0 font-medium"
                style={{ color: "var(--text-secondary)" }}
                title="Quay về tổng quan môn học"
              >
                {subjectName}
              </button>
            ) : (
              <span className="truncate" style={{ color: "var(--text-secondary)" }}>
                {subjectName}
              </span>
            )}
            <span aria-hidden="true">/</span>
            {activeChapter && onOpenChapterOverview ? (
              <button
                type="button"
                onClick={() => onOpenChapterOverview(activeChapter.id)}
                className="truncate hover:underline cursor-pointer bg-transparent border-0 p-0"
                style={{ color: "var(--text-muted)" }}
                title="Quay về chương này"
              >
                {activeChapter.title}
              </button>
            ) : (
              <span className="truncate">{activeChapter?.title ?? "Chưa có chương"}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto">
          <select
            value={chapterValue}
            onChange={(event) => {
              void updateNote(note.id, { chapterId: event.target.value || null });
            }}
            className="h-8 max-w-[130px] md:max-w-[160px] px-2 rounded-[6px] text-[12px] outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-subtle)",
            }}
            aria-label="Chọn chương cho ghi chú"
            title="Chương"
          >
            <option value="">Không chương</option>
            {chapters.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>
                {chapter.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setReminderTitle(`Ôn tập: ${title.trim() || DEFAULT_TITLE}`);
              setReminderDueAt(defaultTomorrowLocalInput());
              setReminderOpen(true);
            }}
            className="w-8 h-8 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
            style={{
              backgroundColor: reminderSaved ? "var(--accent-soft)" : "transparent",
              color: reminderSaved ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
            aria-label="Tạo nhắc lịch ôn tập từ ghi chú này"
            title="Tạo nhắc lịch ôn tập"
          >
            <CalendarPlus className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {allSubjects && allSubjects.length > 1 ? (
            <button
              type="button"
              onClick={() => {
                setTargetSubjectId(note.subjectId);
                setMoveOpen(true);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
              style={{ color: "var(--text-secondary)" }}
              aria-label="Chuyển ghi chú sang môn khác"
              title="Chuyển sang môn khác"
            >
              <FolderInput className="w-4 h-4" strokeWidth={1.5} />
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              void toggleNotePin(note.id);
            }}
            className="w-8 h-8 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
            style={{
              backgroundColor: note.isPinned ? "var(--accent-soft)" : "transparent",
              color: note.isPinned ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
            aria-label={note.isPinned ? "Bỏ ghim ghi chú" : "Ghim ghi chú"}
            aria-pressed={note.isPinned}
            title={note.isPinned ? "Bỏ ghim" : "Ghim"}
          >
            <Pin className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => {
              void toggleNoteArchive(note.id);
            }}
            className="w-8 h-8 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
            style={{
              backgroundColor: note.isArchived ? "var(--coral-soft)" : "transparent",
              color: note.isArchived ? "var(--coral-punch)" : "var(--text-secondary)",
            }}
            aria-label={note.isArchived ? "Bỏ lưu trữ ghi chú" : "Lưu trữ ghi chú"}
            aria-pressed={note.isArchived}
            title={note.isArchived ? "Bỏ lưu trữ" : "Lưu trữ ghi chú"}
          >
            {note.isArchived ? (
              <ArchiveRestore className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Archive className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              void handleSoftDelete();
            }}
            className="w-8 h-8 flex items-center justify-center rounded-[6px] cursor-pointer shrink-0"
            style={{ color: "var(--text-muted)" }}
            aria-label="Chuyển ghi chú vào Thùng rác"
            title="Chuyển vào Thùng rác"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
            style={{ color: saveColor }}
            aria-live="polite"
          >
            {saveStatus === "saving" ? (
              <LoaderCircle className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            ) : saveStatus === "saved" ? (
              <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : null}
            {saveLabel}
          </span>
        </div>
      </div>

      {/* Editor body with 3D Skyward backdrop */}
      <div className="relative flex-1 min-h-0 overflow-y-auto skyward-sky-backdrop">
        <div className="fixed md:sticky top-0 left-0 right-0 h-0 z-0 pointer-events-none">
          <div className="w-full h-[100vh] pointer-events-none">
            <SkywardSceneLoader variant="workspace" theme={theme} disabled={focusMode} />
          </div>
        </div>
        <div
          className="absolute inset-0 z-0 pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(var(--dot-color) 1.25px, transparent 1.25px)",
            backgroundSize: "26px 26px",
            opacity: 0.4,
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 px-3 md:px-6 py-3 md:py-6">
          <div
            className="studa-editor relative w-full max-w-[780px] mx-auto rounded-[16px] px-5 py-6 md:px-10 md:py-8 flex flex-col overflow-hidden"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            {note.isPinned ? <span className="paper-dog-ear" aria-hidden="true" /> : null}
            {note.isArchived ? (
              <div
                className="mb-4 px-3.5 py-2.5 rounded-[10px] flex items-center justify-between gap-3 text-[12px] font-medium"
                style={{
                  backgroundColor: "var(--coral-soft)",
                  color: "var(--coral-punch)",
                  border: "1px solid var(--coral-punch)",
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Archive className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                  Ghi chú này đang được lưu trữ (ẩn khỏi danh sách mặc định).
                </span>
                <button
                  type="button"
                  onClick={() => void toggleNoteArchive(note.id)}
                  className="px-2.5 py-1 rounded-[7px] font-semibold cursor-pointer shrink-0"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--coral-punch)",
                    border: "1px solid var(--coral-punch)",
                  }}
                >
                  Mở lại
                </button>
              </div>
            ) : null}
            {note.isConflictCopy ? (
            <ConflictBanner
              conflictSourceId={note.conflictSourceId}
              onOpenOriginal={onOpenConflictSource}
              onDismissToTrash={() => {
                void softDeleteNote(note.id).then(() => {
                  onDeleted?.();
                });
              }}
            />
          ) : null}

          <input
            type="text"
            value={title}
            onChange={(event) => {
              const nextTitle = event.target.value;
              setTitle(nextTitle);
              scheduleSave({ title: nextTitle });
            }}
            onBlur={handleTitleBlur}
            placeholder={DEFAULT_TITLE}
            maxLength={240}
            className="studa-title-input w-full bg-transparent border-0 outline-none text-[24px] font-bold leading-[1.3] tracking-[-0.02em] p-0 mb-3"
            style={{ color: "var(--text-primary)" }}
            aria-label="Tiêu đề ghi chú"
          />

          <div className="mb-4">
            <TagInput key={note.id} noteId={note.id} />
          </div>

          <div className="mb-4">
            <EditorToolbar
              editor={editor}
              onInsertLatex={openInsertMath}
              extraActions={
                <>
                  <AttachmentToolbarButton
                    noteId={note.id}
                    editor={editor}
                    onError={(message) => setUploadError(message)}
                  />
                  {extraToolbarActions}
                </>
              }
            />
          </div>

          {uploadError ? (
            <div
              role="alert"
              className="mb-4 px-3 py-2 rounded-[6px] flex items-center justify-between gap-3 text-[13px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--status-danger)",
                border: "1px solid var(--status-danger)",
              }}
            >
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={() => setUploadError(null)}
                className="p-1 rounded-[4px] cursor-pointer shrink-0"
                style={{ color: "var(--text-muted)" }}
                aria-label="Đóng thông báo lỗi"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ) : null}

          <EditorContent editor={editor} />

          {/* Paper footer: word count, last updated, Markdown export */}
          <div
            className="mt-8 pt-3 flex items-center justify-between gap-3 flex-wrap text-[11px]"
            style={{
              borderTop: "1px solid var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            <div className="flex items-center gap-3 font-mono-num">
              <span>{wordCount} từ</span>
              {updatedLabel ? <span>Cập nhật {updatedLabel}</span> : null}
            </div>
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] text-[11px] font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-subtle)",
              }}
              title="Tải ghi chú dạng Markdown (.md)"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
              Xuất .md
            </button>
          </div>
          </div>
        </div>
      </div>

      {/* Quick Reminder Modal */}
      <Modal
        open={reminderOpen}
        title="Tạo nhắc lịch ôn tập"
        onClose={() => setReminderOpen(false)}
      >
        <form onSubmit={(e) => void handleQuickReminderSubmit(e)} className="flex flex-col gap-3">
          <Input
            id="note-reminder-title"
            label="Nội dung nhắc"
            required
            value={reminderTitle}
            onChange={(e) => setReminderTitle(e.target.value)}
          />
          <Input
            id="note-reminder-due"
            type="datetime-local"
            label="Thời gian nhắc"
            required
            value={reminderDueAt}
            onChange={(e) => setReminderDueAt(e.target.value)}
          />
          <div className="flex justify-end gap-2 mt-1">
            <Button variant="secondary" onClick={() => setReminderOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Lưu nhắc lịch
            </Button>
          </div>
        </form>
      </Modal>

      {/* Move Note to Another Subject Modal */}
      <Modal
        open={moveOpen}
        title="Chuyển ghi chú sang môn khác"
        onClose={() => setMoveOpen(false)}
      >
        <form onSubmit={(e) => void handleMoveSubjectSubmit(e)} className="flex flex-col gap-3">
          <label
            htmlFor="move-note-subject"
            className="text-[13px] font-medium"
            style={{ color: "var(--text-primary)" }}
          >
            Chọn môn học đích
          </label>
          <select
            id="move-note-subject"
            value={targetSubjectId}
            onChange={(e) => setTargetSubjectId(e.target.value)}
            className="h-10 px-3 rounded-[8px] text-[13px] outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {(allSubjects ?? []).map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name} ({sub.semesterName})
              </option>
            ))}
          </select>
          <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
            Ghi chú sẽ được chuyển sang môn mới (chưa gán chương).
          </p>
          <div className="flex justify-end gap-2 mt-1">
            <Button variant="secondary" onClick={() => setMoveOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Chuyển ngay
            </Button>
          </div>
        </form>
      </Modal>

      <AttachmentPreviewModal
        preview={previewAttachment}
        onClose={() => setPreviewAttachment(null)}
      />

      {/* LaTeX insert/edit modal */}
      <Modal
        open={mathDialog !== null}
        title={isEditingExistingMath ? "Sửa công thức LaTeX" : "Chèn công thức LaTeX"}
        onClose={() => setMathDialog(null)}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
              {mathDialog?.mode === "block"
                ? "Công thức khối (hiển thị riêng một dòng)"
                : "Công thức nội tuyến (nằm trong dòng chữ)"}
            </span>
          </div>

          <textarea
            autoFocus
            rows={3}
            value={mathDialog?.latex ?? ""}
            onChange={(event) => {
              const nextLatex = event.target.value;
              setMathDialog((prev) => (prev ? { ...prev, latex: nextLatex } : prev));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                handleMathSubmit();
              }
            }}
            placeholder="Ví dụ: \frac{a}{b} hoặc \sum_{i=1}^{n} i"
            className="w-full resize-y rounded-[6px] p-2.5 text-[13px] outline-none"
            style={{
              fontFamily: "var(--font-mono)",
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-subtle)",
            }}
            aria-label="Mã LaTeX"
          />

          <div>
            <div
              className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
              style={{ color: "var(--text-muted)" }}
            >
              Xem trước
            </div>
            <div
              className="overflow-x-auto max-w-full rounded-[8px] px-3 py-4 text-center"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {mathPreviewHtml ? (
                <div dangerouslySetInnerHTML={{ __html: mathPreviewHtml }} />
              ) : (
                <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
                  Nhập công thức để xem trước
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-1">
            <Button variant="secondary" onClick={() => setMathDialog(null)}>
              Hủy
            </Button>
            <Button
              variant="primary"
              disabled={!mathDialog?.latex.trim()}
              onClick={handleMathSubmit}
            >
              {isEditingExistingMath ? "Cập nhật" : "Chèn"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
