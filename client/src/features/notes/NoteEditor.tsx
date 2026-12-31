import type { Chapter, Note } from "@studa/shared";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import katex from "katex";
import {
  ArrowLeft,
  BookOpen,
  Check,
  FileText,
  LoaderCircle,
  Pin,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  AttachmentPreviewModal,
  type AttachmentPreviewState,
} from "../attachments/AttachmentPreviewModal";
import { AttachmentToolbarButton } from "../attachments/AttachmentToolbarButton";
import { ImageCardNode } from "../attachments/ImageCardNode";
import { PdfChipNode } from "../attachments/PdfChipNode";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { createStudyEditorExtensions } from "../../lib/editor/create-extensions";
import { extractPlainText } from "../../lib/editor/extract-plain-text";
import {
  softDeleteNote,
  toggleNotePin,
  updateNote,
} from "../../lib/repositories/note-repo";
import { ConflictBanner } from "./ConflictBanner";
import { EditorToolbar, type MathMode } from "./EditorToolbar";
import { TagInput } from "./TagInput";
import { useNoteById, useNoteEditor } from "./useNotes";

export interface NoteEditorProps {
  noteId: string;
  subjectName: string;
  chapters: Chapter[];
  onBack?: () => void;
  onDeleted?: () => void;
  onOpenConflictSource?: (noteId: string) => void;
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

function NoteEditorInner({
  note,
  subjectName,
  chapters,
  onBack,
  onDeleted,
  onOpenConflictSource,
  extraToolbarActions,
}: NoteEditorProps & { note: Note }) {
  const { saveStatus, scheduleSave, flushSave } = useNoteEditor(note.id);
  const [title, setTitle] = useState(note.title);
  const [mathDialog, setMathDialog] = useState<MathDialogState | null>(null);
  const [previewAttachment, setPreviewAttachment] =
    useState<AttachmentPreviewState | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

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
            <span className="truncate" style={{ color: "var(--text-secondary)" }}>
              {subjectName}
            </span>
            <span aria-hidden="true">/</span>
            <span className="truncate">{activeChapter?.title ?? "Chưa có chương"}</span>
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

      {/* Editor body */}
      <div className="flex-1 min-h-0 overflow-y-auto skyward-canvas">
        <div
          className="studa-editor relative w-full max-w-[780px] mx-auto my-3 md:my-6 rounded-[14px] px-5 py-6 md:px-10 md:py-8 flex flex-col overflow-hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {note.isPinned ? <span className="paper-dog-ear" aria-hidden="true" /> : null}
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
        </div>
      </div>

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
