import type { SyncStatus } from "@studa/shared";
import { AlertTriangle, CheckCircle2, CloudOff, Lock, RefreshCw } from "lucide-react";

export interface SyncPillProps {
  status: SyncStatus;
  pendingCount?: number;
  compact?: boolean;
}

export function SyncPill({ status, pendingCount = 0, compact = false }: SyncPillProps) {
  const config: Record<
    SyncStatus,
    {
      label: string;
      compactLabel: string;
      color: string;
      Icon: typeof CheckCircle2;
      spin?: boolean;
    }
  > = {
    synced: {
      label: "Đã đồng bộ • Offline-ready",
      compactLabel: "Đã đồng bộ",
      color: "var(--status-success)",
      Icon: CheckCircle2,
    },
    syncing: {
      label: "Đang đồng bộ...",
      compactLabel: "Đang sync",
      color: "var(--accent-primary)",
      Icon: RefreshCw,
      spin: true,
    },
    offline: {
      label: pendingCount > 0 ? `Offline • ${pendingCount} chờ sync` : "Offline",
      compactLabel: pendingCount > 0 ? `Offline (${pendingCount})` : "Offline",
      color: "var(--status-warning)",
      Icon: CloudOff,
    },
    auth_required: {
      label: "Cần đăng nhập lại",
      compactLabel: "Đăng nhập",
      color: "var(--status-danger)",
      Icon: Lock,
    },
    conflict: {
      label: "Có bản xung đột",
      compactLabel: "Xung đột",
      color: "var(--status-warning)",
      Icon: AlertTriangle,
    },
  };

  const { label, compactLabel, color, Icon, spin } = config[status];

  return (
    <div
      className={
        compact
          ? "inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium font-mono-num shrink-0"
          : "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium font-mono-num"
      }
      title={compact ? label : undefined}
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
      {compact ? (
        <span className="hidden min-[380px]:inline truncate max-w-[84px]">
          {compactLabel}
        </span>
      ) : (
        <span className="truncate">{label}</span>
      )}
    </div>
  );
}
