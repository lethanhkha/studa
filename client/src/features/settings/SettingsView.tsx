import type { SyncStatus } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Database,
  Download,
  EyeOff,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  User,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { SyncPill } from "../../components/ui/SyncPill";
import { studaDb } from "../../lib/db/studa-db";
import {
  CURRENT_APP_VERSION,
  CURRENT_COMMIT_SHA,
  CURRENT_VERSION_CODE,
  checkForAppUpdate,
  openApkDownload,
  type UpdateCheckResult,
} from "../../lib/capacitor/app-updater";
import { SkywardPageShell } from "../skyward/SkywardPageShell";

export interface SettingsViewProps {
  userEmail: string;
  theme: "light" | "dark";
  focusMode: boolean;
  syncStatus: SyncStatus;
  pendingOutboxCount: number;
  onToggleTheme: () => void;
  onToggleFocusMode: () => void;
  onTriggerSync: () => void;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  userEmail,
  theme,
  focusMode,
  syncStatus,
  pendingOutboxCount,
  onToggleTheme,
  onToggleFocusMode,
  onTriggerSync,
  onLogout,
}: SettingsViewProps) {
  const surfaceBg = "var(--glass-panel-bg)";
  const [updateState, setUpdateState] = useState<
    "idle" | "checking" | "up_to_date" | "available" | "error"
  >("idle");
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  async function handleCheckUpdate() {
    setUpdateState("checking");
    try {
      const res = await checkForAppUpdate();
      if (!res) {
        setUpdateInfo(null);
        setUpdateState("error");
        return;
      }
      setUpdateInfo(res);
      setUpdateState(res.hasUpdate ? "available" : "up_to_date");
    } catch {
      setUpdateInfo(null);
      setUpdateState("error");
    }
  }

  const stats = useLiveQuery(async () => {
    const [semesters, subjects, chapters, notes, attachments, reminders] =
      await Promise.all([
        studaDb.semesters.filter((r) => !r.deletedAt).count(),
        studaDb.subjects.filter((r) => !r.deletedAt).count(),
        studaDb.chapters.filter((r) => !r.deletedAt).count(),
        studaDb.notes.filter((r) => !r.deletedAt).count(),
        studaDb.attachments.filter((r) => !r.deletedAt).count(),
        studaDb.reminders.filter((r) => !r.deletedAt).count(),
      ]);
    return { semesters, subjects, chapters, notes, attachments, reminders };
  }, []);

  const statTiles = [
    { label: "Học kỳ", value: stats?.semesters ?? 0, color: "var(--accent-primary)" },
    { label: "Môn học", value: stats?.subjects ?? 0, color: "var(--coral-punch)" },
    { label: "Chương", value: stats?.chapters ?? 0, color: "var(--status-success)" },
    { label: "Ghi chú", value: stats?.notes ?? 0, color: "var(--accent-primary)" },
    { label: "Đính kèm", value: stats?.attachments ?? 0, color: "var(--status-warning)" },
    { label: "Lịch nhắc", value: stats?.reminders ?? 0, color: "var(--coral-punch)" },
  ];

  return (
    <SkywardPageShell theme={theme} focusMode={focusMode} maxWidthClass="max-w-[920px]">
      <section
        className="rounded-[16px] p-5 md:p-6"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-popover)",
        }}
      >
        <h1
          className="text-[22px] font-bold tracking-[-0.02em] flex items-center gap-2"
          style={{ color: "var(--text-primary)" }}
        >
          <Settings className="w-5 h-5" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
          Cài đặt Studa
        </h1>
        <p className="text-[13px] mt-1" style={{ color: "var(--text-secondary)" }}>
          Tùy chỉnh trải nghiệm Skyward Paper Studio, đồng bộ cloud và quản lý dữ liệu offline.
        </p>
      </section>

      {/* Account & Cloud Sync */}
      <section
        className="rounded-[14px] p-5 flex flex-col gap-4"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-primary)" }}
            >
              <User className="w-5 h-5" strokeWidth={1.7} />
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-bold truncate" style={{ color: "var(--text-primary)" }}>
                {userEmail}
              </div>
              <div className="text-[12px] font-mono-num" style={{ color: "var(--text-muted)" }}>
                Đang chờ đồng bộ: {pendingOutboxCount} thao tác
              </div>
            </div>
          </div>
          <SyncPill status={syncStatus} pendingCount={pendingOutboxCount} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={onTriggerSync}>
            <RefreshCw className="w-4 h-4" strokeWidth={1.7} />
            Đồng bộ ngay
          </Button>
          <Button variant="secondary" onClick={() => void onLogout()}>
            <LogOut className="w-4 h-4" strokeWidth={1.7} />
            Đăng xuất
          </Button>
        </div>
      </section>

      {/* Theme & 3D Focus Mode */}
      <section
        className="rounded-[14px] p-5 flex flex-col gap-4"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2 className="text-[15px] font-bold" style={{ color: "var(--text-primary)" }}>
          Giao diện &amp; Hiệu ứng 3D
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              if (theme !== "light") onToggleTheme();
            }}
            className="p-4 rounded-[12px] text-left flex items-center gap-3 cursor-pointer"
            style={{
              backgroundColor: theme === "light" ? "var(--accent-soft)" : "var(--bg-surface)",
              border: `1.5px solid ${theme === "light" ? "var(--accent-primary)" : "var(--border-subtle)"}`,
            }}
          >
            <Sun className="w-5 h-5" style={{ color: "#F59E0B" }} strokeWidth={1.75} />
            <div>
              <div className="text-[14px] font-bold" style={{ color: "var(--text-primary)" }}>
                Nắng Sớm Sổ Tay
              </div>
              <div className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                Chế độ Sáng ấm áp
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (theme !== "dark") onToggleTheme();
            }}
            className="p-4 rounded-[12px] text-left flex items-center gap-3 cursor-pointer"
            style={{
              backgroundColor: theme === "dark" ? "var(--accent-soft)" : "var(--bg-surface)",
              border: `1.5px solid ${theme === "dark" ? "var(--accent-primary)" : "var(--border-subtle)"}`,
            }}
          >
            <Moon className="w-5 h-5" style={{ color: "var(--accent-primary)" }} strokeWidth={1.75} />
            <div>
              <div className="text-[14px] font-bold" style={{ color: "var(--text-primary)" }}>
                Hoàng Hôn Đèn Bàn
              </div>
              <div className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                Chế độ Tối dịu mắt
              </div>
            </div>
          </button>
        </div>

        <div
          className="p-4 rounded-[12px] flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <div className="flex items-center gap-3">
            {focusMode ? (
              <EyeOff className="w-5 h-5" style={{ color: "var(--text-muted)" }} strokeWidth={1.7} />
            ) : (
              <Sparkles className="w-5 h-5" style={{ color: "var(--coral-punch)" }} strokeWidth={1.7} />
            )}
            <div>
              <div className="text-[14px] font-semibold" style={{ color: "var(--text-primary)" }}>
                Hiệu ứng Origami 3D
              </div>
              <div className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                {focusMode
                  ? "Đang bật Chế độ Tập trung (tắt chuyển động 3D)."
                  : "Đang bật khinh khí cầu, máy bay giấy 3D & pháo ăn mừng."}
              </div>
            </div>
          </div>
          <Button variant="secondary" onClick={onToggleFocusMode}>
            {focusMode ? "Bật lại 3D" : "Tắt 3D (Tập trung)"}
          </Button>
        </div>
      </section>

      {/* App Version & Update */}
      <section
        className="rounded-[14px] p-5 flex flex-col gap-3"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2
          className="text-[15px] font-bold flex items-center gap-2"
          style={{ color: "var(--text-primary)" }}
        >
          <Download className="w-4 h-4" style={{ color: "var(--accent-primary)" }} strokeWidth={1.7} />
          Ứng dụng &amp; Cập nhật
        </h2>

        <div className="text-[13px] font-mono-num" style={{ color: "var(--text-secondary)" }}>
          v{CURRENT_APP_VERSION} · build #{CURRENT_VERSION_CODE} ({CURRENT_COMMIT_SHA})
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => void handleCheckUpdate()}
            disabled={updateState === "checking"}
          >
            <RefreshCw className="w-4 h-4" strokeWidth={1.7} />
            {updateState === "checking" ? "Đang kiểm tra..." : "Kiểm tra cập nhật"}
          </Button>

          {updateState === "available" && updateInfo?.downloadUrl ? (
            <Button
              variant="primary"
              onClick={() => void openApkDownload(updateInfo.downloadUrl)}
            >
              <Download className="w-4 h-4" strokeWidth={1.7} />
              Tải APK v{updateInfo.latestVersion}
            </Button>
          ) : null}
        </div>

        {updateState === "up_to_date" ? (
          <p className="text-[12px]" style={{ color: "var(--status-success)" }}>
            Bạn đang dùng phiên bản mới nhất.
          </p>
        ) : updateState === "available" && updateInfo ? (
          <p className="text-[12px]" style={{ color: "var(--accent-primary)" }}>
            Đã có bản cập nhật v{updateInfo.latestVersion} (build #{updateInfo.latestVersionCode}).
          </p>
        ) : updateState === "error" ? (
          <p className="text-[12px]" style={{ color: "var(--status-danger)" }}>
            Không thể kiểm tra cập nhật. Vui lòng kiểm tra kết nối mạng và thử lại.
          </p>
        ) : null}
      </section>

      {/* Local Offline Stats */}
      <section
        className="rounded-[14px] p-5 flex flex-col gap-3 mb-4"
        style={{
          background: surfaceBg,
          backdropFilter: "var(--glass-filter)",
          WebkitBackdropFilter: "var(--glass-filter)",
          border: "1px solid var(--glass-border)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2 className="text-[15px] font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
          <Database className="w-4 h-4" style={{ color: "var(--status-success)" }} strokeWidth={1.7} />
          Dữ liệu lưu cục bộ (IndexedDB)
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {statTiles.map((tile) => (
            <div
              key={tile.label}
              className="rounded-[10px] p-3 text-center"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div
                className="text-[20px] font-bold font-mono-num leading-none"
                style={{ color: tile.color }}
              >
                {tile.value}
              </div>
              <div className="text-[11px] mt-1.5" style={{ color: "var(--text-muted)" }}>
                {tile.label}
              </div>
            </div>
          ))}
        </div>
      </section>
    </SkywardPageShell>
  );
}
