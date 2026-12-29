import type { SyncStatus } from "@studa/shared";
import { AlertTriangle, CheckCircle2, CloudOff, Lock, RefreshCw } from "lucide-react";

export interface SyncPillProps {
  status: SyncStatus;
  pendingCount?: number;
}

export function SyncPill({ status, pendingCount = 0 }: SyncPillProps) {
  const config: Record<
    SyncStatus,
    { label: string; color: string; Icon: typeof CheckCircle2; spin?: boolean }
  > = {
    synced: {
      label: "Đã đồng bộ • Offline-ready",
      color: "var(--status-success)",
      Icon: CheckCircle2,
    },
    syncing: {
      label: "Đang đồng bộ...",
      color: "var(--accent-primary)",
      Icon: RefreshCw,
      spin: true,
    },
    offline: {
      label: pendingCount > 0 ? `Offline • ${pendingCount} chờ sync` : "Offline",
      color: "var(--status-warning)",
      Icon: CloudOff,
    },
    auth_required: {
      label: "Cần đăng nhập lại",
      color: "var(--status-danger)",
      Icon: Lock,
    },
    conflict: {
      label: "Có bản xung đột",
      color: "var(--status-warning)",
      Icon: AlertTriangle,
    },
  };

  const { label, color, Icon, spin } = config[status];

  return (
    <div
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium font-mono-num"
      style={{
        backgroundColor: "var(--bg-elevated)",
        border: "1px solid var(--border-subtle)",
        color,
      }}
    >
      <Icon
        className={`w-3.5 h-3.5 shrink-0 ${spin ? "animate-spin" : ""}`}
        strokeWidth={1.5}
      />
      <span className="truncate">{label}</span>
    </div>
  );
}
