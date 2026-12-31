import type { Editor } from "@tiptap/react";
import { FileUp, ImagePlus, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { GlassTooltip } from "../../components/ui/GlassTooltip";
import { pickPdfDocument, pickWhiteboardPhoto } from "../../lib/capacitor/camera-bridge";
import {
  AttachmentValidationError,
  saveAttachmentOfflineFirst,
} from "../../lib/repositories/attachment-repo";

export interface AttachmentToolbarButtonProps {
  noteId: string;
  editor: Editor | null;
  onError: (message: string) => void;
}

export function AttachmentToolbarButton({
  noteId,
  editor,
  onError,
}: AttachmentToolbarButtonProps) {
  const [busyKind, setBusyKind] = useState<"image" | "pdf" | null>(null);

  async function handleAttach(kind: "image" | "pdf") {
    if (!editor || busyKind) return;

    const file = kind === "image" ? await pickWhiteboardPhoto() : await pickPdfDocument();
    if (!file) return;

    setBusyKind(kind);
    try {
      const saved = await saveAttachmentOfflineFirst(noteId, file);
      if (saved.kind === "image") {
        editor
          .chain()
          .focus()
          .insertContent({
            type: "imageCard",
            attrs: {
              attachmentId: saved.id,
              originalName: saved.originalName,
              sizeBytes: saved.sizeBytes,
              alt: saved.originalName,
            },
          })
          .run();
      } else {
        editor
          .chain()
          .focus()
          .insertContent({
            type: "pdfChip",
            attrs: {
              attachmentId: saved.id,
              originalName: saved.originalName,
              sizeBytes: saved.sizeBytes,
            },
          })
          .run();
      }
    } catch (error) {
      if (error instanceof AttachmentValidationError) {
        onError(error.message);
      } else {
        onError("Không thể đính kèm tệp lúc này. Nội dung ghi chú vẫn được giữ nguyên.");
      }
    } finally {
      setBusyKind(null);
    }
  }

  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <GlassTooltip label="Chèn ảnh chụp bảng (JPG, PNG, WEBP ≤ 10 MB)">
        <button
          type="button"
          onClick={() => {
            void handleAttach("image");
          }}
          disabled={!editor || busyKind !== null}
          className="h-7 px-2 rounded-[6px] flex items-center gap-1 text-[12px] font-medium cursor-pointer disabled:opacity-50"
          style={{ color: "var(--text-secondary)" }}
          aria-label="Chèn ảnh chụp bảng"
        >
          {busyKind === "image" ? (
            <LoaderCircle className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
          ) : (
            <ImagePlus className="w-3.5 h-3.5" strokeWidth={1.5} />
          )}
          <span className="hidden sm:inline">Ảnh</span>
        </button>
      </GlassTooltip>
      <GlassTooltip label="Đính kèm tài liệu PDF (≤ 25 MB)">
        <button
          type="button"
          onClick={() => {
            void handleAttach("pdf");
          }}
          disabled={!editor || busyKind !== null}
          className="h-7 px-2 rounded-[6px] flex items-center gap-1 text-[12px] font-medium cursor-pointer disabled:opacity-50"
          style={{ color: "var(--text-secondary)" }}
          aria-label="Đính kèm PDF"
        >
          {busyKind === "pdf" ? (
            <LoaderCircle className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
          ) : (
            <FileUp className="w-3.5 h-3.5" strokeWidth={1.5} />
          )}
          <span className="hidden sm:inline">PDF</span>
        </button>
      </GlassTooltip>
    </div>
  );
}
