import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { getAttachmentBlob } from "../../lib/repositories/attachment-repo";

export interface AttachmentPreviewState {
  attachmentId: string;
  kind: "image" | "pdf";
  originalName: string;
}

export interface AttachmentPreviewModalProps {
  preview: AttachmentPreviewState | null;
  onClose: () => void;
}

export function AttachmentPreviewModal({ preview, onClose }: AttachmentPreviewModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!preview) {
      setObjectUrl(null);
      setErrorMessage(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    setLoading(true);
    setErrorMessage(null);
    setObjectUrl(null);

    void getAttachmentBlob(preview.attachmentId).then((entry) => {
      if (cancelled) return;
      setLoading(false);
      if (!entry) {
        setErrorMessage("Chưa tìm thấy tệp trong bộ nhớ offline. Hãy kết nối mạng để tải về.");
        return;
      }
      createdUrl = URL.createObjectURL(entry.blob);
      setObjectUrl(createdUrl);
    });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [preview]);

  function handleDownload() {
    if (!objectUrl || !preview) return;
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = preview.originalName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <Modal
      open={preview !== null}
      title={preview?.originalName ?? "Xem tệp đính kèm"}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <div className="flex flex-col gap-3">
        {loading ? (
          <div
            className="h-64 flex items-center justify-center gap-2 text-[13px]"
            style={{ color: "var(--text-muted)" }}
          >
            <LoaderCircle className="w-4 h-4 animate-spin" strokeWidth={1.5} />
            Đang mở tệp từ bộ nhớ cục bộ...
          </div>
        ) : errorMessage ? (
          <div
            className="p-4 rounded-[8px] text-[13px]"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--status-danger)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            {errorMessage}
          </div>
        ) : objectUrl && preview?.kind === "image" ? (
          <div
            className="rounded-[8px] overflow-hidden flex items-center justify-center"
            style={{
              backgroundColor: "var(--bg-elevated)",
              border: "1px solid var(--border-subtle)",
              maxHeight: "65vh",
            }}
          >
            <img
              src={objectUrl}
              alt={preview.originalName}
              className="max-w-full max-h-[65vh] object-contain"
            />
          </div>
        ) : objectUrl && preview?.kind === "pdf" ? (
          <iframe
            src={objectUrl}
            title={preview.originalName}
            className="w-full rounded-[8px]"
            style={{
              height: "65vh",
              border: "1px solid var(--border-subtle)",
              backgroundColor: "var(--bg-elevated)",
            }}
          />
        ) : null}

        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={handleDownload} disabled={!objectUrl}>
            <Download className="w-4 h-4" strokeWidth={1.5} />
            Tải xuống
          </Button>
          <Button variant="primary" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
