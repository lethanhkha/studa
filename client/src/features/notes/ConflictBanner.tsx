import { AlertTriangle, ExternalLink, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/Button";

export interface ConflictBannerProps {
  conflictSourceId: string | null;
  onOpenOriginal?: (noteId: string) => void;
  onDismissToTrash: () => void;
}

export function ConflictBanner({
  conflictSourceId,
  onOpenOriginal,
  onDismissToTrash,
}: ConflictBannerProps) {
  return (
    <div
      role="alert"
      className="mb-4 p-3 rounded-[8px] flex flex-col gap-2.5 text-[13px]"
      style={{
        backgroundColor: "var(--bg-elevated)",
        border: "1px solid var(--status-warning)",
        color: "var(--text-primary)",
      }}
    >
      <div className="flex items-start gap-2">
        <AlertTriangle
          className="w-4 h-4 shrink-0 mt-0.5"
          style={{ color: "var(--status-warning)" }}
          strokeWidth={1.5}
        />
        <div>
          <p className="font-semibold">Bản sao xung đột khi đồng bộ offline</p>
          <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Ghi chú này được chỉnh sửa song song trên hai thiết bị. Studa đã giữ lại cả hai phiên bản để không mất dữ liệu.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-6">
        {conflictSourceId && onOpenOriginal ? (
          <Button variant="secondary" onClick={() => onOpenOriginal(conflictSourceId)}>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
            Mở bản gốc
          </Button>
        ) : null}
        <Button variant="danger" onClick={onDismissToTrash}>
          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
          Đã đối chiếu — Chuyển vào Thùng rác
        </Button>
      </div>
    </div>
  );
}
