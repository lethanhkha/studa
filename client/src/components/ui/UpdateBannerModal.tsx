import { Download, Sparkles } from "lucide-react";
import type { UpdateCheckResult } from "../../lib/capacitor/app-updater";
import { Button } from "./Button";
import { Modal } from "./Modal";

export interface UpdateBannerModalProps {
  open: boolean;
  update: UpdateCheckResult | null;
  onDismiss: () => void;
  onDownload: () => void;
}

export function UpdateBannerModal({
  open,
  update,
  onDismiss,
  onDownload,
}: UpdateBannerModalProps) {
  if (!update) return null;

  const notes = update.releaseNotes?.trim();

  return (
    <Modal open={open} title="Có bản cập nhật mới" onClose={onDismiss}>
      <div className="flex flex-col gap-4">
        <div
          className="rounded-[12px] p-4 flex items-center gap-3"
          style={{
            backgroundColor: "var(--accent-soft)",
            border: "1px solid var(--accent-primary)",
          }}
        >
          <div
            className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "#FFFFFF",
            }}
          >
            <Sparkles className="w-5 h-5" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <div
              className="text-[14px] font-bold font-mono-num"
              style={{ color: "var(--text-primary)" }}
            >
              v{update.currentVersion} → v{update.latestVersion}
            </div>
            <div className="text-[12px] mt-0.5" style={{ color: "var(--text-secondary)" }}>
              build #{update.latestVersionCode}
            </div>
          </div>
        </div>

        {notes ? (
          <div
            className="rounded-[12px] p-3.5 text-[13px] whitespace-pre-wrap"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {notes}
          </div>
        ) : null}

        <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
          Cài đè trực tiếp sẽ giữ nguyên toàn bộ ghi chú offline của bạn.
        </p>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onDismiss}>
            Để sau
          </Button>
          <Button type="button" variant="primary" onClick={onDownload}>
            <Download className="w-4 h-4" strokeWidth={1.7} />
            Tải &amp; Cài đặt APK
          </Button>
        </div>
      </div>
    </Modal>
  );
}
