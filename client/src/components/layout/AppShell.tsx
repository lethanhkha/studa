import {
  BookOpen,
  CalendarClock,
  FileText,
  FolderOpen,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { SyncPill } from "../ui/SyncPill";

type MobileTab = "subjects" | "notes" | "deadlines" | "search";

export interface AppShellProps {
  userEmail: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => Promise<void>;
}

export function AppShell({ userEmail, theme, onToggleTheme, onLogout }: AppShellProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>("notes");

  return (
    <div
      className="h-full w-full flex flex-col md:flex-row overflow-hidden"
      style={{ backgroundColor: "var(--bg-canvas)", color: "var(--text-primary)" }}
    >
      {/* Mobile Top Bar */}
      <header
        className="flex md:hidden items-center justify-between px-4 h-14 shrink-0"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2">
          <BookOpen
            className="w-5 h-5"
            style={{ color: "var(--accent-primary)" }}
            strokeWidth={1.5}
          />
          <span className="text-[16px] font-bold tracking-tight">Studa</span>
        </div>
        <div className="flex items-center gap-2">
          <SyncPill status="synced" />
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 flex items-center justify-center rounded-[6px] cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
            aria-label="Đổi giao diện Sáng / Tối"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Sun className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside
        className="hidden md:flex flex-col w-[240px] shrink-0 h-full"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderRight: "1px solid var(--border-subtle)",
        }}
      >
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen
              className="w-5 h-5"
              style={{ color: "var(--accent-primary)" }}
              strokeWidth={1.5}
            />
            <span className="text-[16px] font-bold tracking-tight">Studa</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded-[6px] cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
            aria-label="Đổi giao diện Sáng / Tối"
          >
            {theme === "light" ? (
              <Moon className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Sun className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="px-3 mb-3">
          <div
            className="h-9 px-3 rounded-[6px] flex items-center justify-between text-[13px] font-medium"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <span>Chưa chọn học kỳ</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 flex flex-col gap-1">
          <div
            className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Môn học
          </div>
          <div
            className="px-2 py-3 rounded-[6px] text-[13px]"
            style={{
              color: "var(--text-muted)",
              border: "1px dashed var(--border-subtle)",
            }}
          >
            Sẵn sàng tạo cây môn học ở Lát cắt 1 (S1).
          </div>

          <div className="mt-4 flex flex-col gap-1">
            <button
              type="button"
              className="h-9 px-2.5 rounded-[6px] flex items-center justify-between text-[13px] font-medium cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <span className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4" strokeWidth={1.5} />
                Deadline &amp; Ôn tập
              </span>
              <span
                className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-full"
                style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-muted)" }}
              >
                0
              </span>
            </button>
            <button
              type="button"
              className="h-9 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              Thùng rác
            </button>
            <button
              type="button"
              className="h-9 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium cursor-pointer"
              style={{ color: "var(--text-secondary)" }}
            >
              <Settings className="w-4 h-4" strokeWidth={1.5} />
              Cài đặt
            </button>
          </div>
        </nav>

        <div
          className="p-3 flex flex-col gap-2"
          style={{ borderTop: "1px solid var(--border-subtle)" }}
        >
          <SyncPill status="synced" />
          <div className="flex items-center justify-between gap-2 px-1">
            <span
              className="text-[12px] truncate"
              style={{ color: "var(--text-muted)" }}
              title={userEmail}
            >
              {userEmail}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="p-1.5 rounded-[6px] cursor-pointer shrink-0"
              style={{ color: "var(--text-muted)" }}
              aria-label="Đăng xuất"
            >
              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </aside>

      {/* Desktop Middle Notes List Column */}
      <section
        className="hidden md:flex flex-col w-[300px] shrink-0 h-full"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderRight: "1px solid var(--border-subtle)",
        }}
      >
        <div
          className="p-3 shrink-0"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <button
            type="button"
            className="w-full h-9 px-3 rounded-[6px] flex items-center justify-between text-[13px] cursor-pointer"
            style={{
              backgroundColor: "var(--bg-elevated)",
              color: "var(--text-muted)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <span className="flex items-center gap-2">
              <Search className="w-4 h-4" strokeWidth={1.5} />
              Tìm nhanh...
            </span>
            <kbd className="font-mono-num text-[11px]">Ctrl+K</kbd>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto flex items-center justify-center">
          <EmptyState
            icon={FileText}
            title="Chưa có ghi chú"
            description="Khi tạo môn học ở S1 và trình soạn thảo ở S2, danh sách ghi chú sẽ hiển thị tại đây."
          />
        </div>
      </section>

      {/* Main Editor Area (Desktop) / Active Tab Area (Mobile) */}
      <main
        className="flex-1 h-full overflow-y-auto flex flex-col items-center justify-center p-6"
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        <div className="hidden md:block">
          <EmptyState
            icon={BookOpen}
            title="Không gian học tập Studa đã sẵn sàng"
            description="Nền tảng S0 đã hoàn tất với hệ thống màu Calm Academic Paper, xác thực fail-closed và cơ sở dữ liệu offline Dexie."
            action={
              <Button variant="primary" disabled>
                <Plus className="w-4 h-4" strokeWidth={1.5} />
                Tạo ghi chú đầu tiên (S2)
              </Button>
            }
          />
        </div>

        <div className="block md:hidden w-full">
          {mobileTab === "subjects" ? (
            <EmptyState
              icon={FolderOpen}
              title="Chưa có môn học nào"
              description="Quản lý cây Học kỳ → Môn học → Chương sẽ được kích hoạt ở Lát cắt 1 (S1)."
            />
          ) : mobileTab === "deadlines" ? (
            <EmptyState
              icon={CalendarClock}
              title="Chưa có deadline nào"
              description="Lịch nhắc ôn tập & deadline theo môn sẽ được kích hoạt ở Lát cắt 5 (S5)."
            />
          ) : mobileTab === "search" ? (
            <EmptyState
              icon={Search}
              title="Tìm kiếm toàn văn offline"
              description="Tìm nhanh tiếng Việt có/không dấu (< 100ms) sẽ được kích hoạt ở Lát cắt 4 (S4)."
            />
          ) : (
            <EmptyState
              icon={FileText}
              title="Ghi chú học tập Studa"
              description="Nền tảng S0 đã sẵn sàng. Bắt đầu thêm môn học ở S1 và ghi chú với công thức LaTeX, code block ở S2."
            />
          )}
        </div>
      </main>

      {/* Mobile Floating Action Button */}
      <button
        type="button"
        className="md:hidden fixed right-4 bottom-20 w-14 h-14 rounded-2xl flex items-center justify-center cursor-pointer"
        style={{
          backgroundColor: "var(--accent-primary)",
          color: "#FFFFFF",
          boxShadow: "var(--shadow-popover)",
        }}
        aria-label="Tạo nhanh ghi chú"
      >
        <Plus className="w-6 h-6" strokeWidth={1.75} />
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        className="flex md:hidden items-center justify-around h-16 shrink-0"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderTop: "1px solid var(--border-subtle)",
        }}
        aria-label="Điều hướng chính"
      >
        {(
          [
            { id: "subjects", label: "Môn học", Icon: FolderOpen },
            { id: "notes", label: "Ghi chú", Icon: FileText },
            { id: "deadlines", label: "Deadline", Icon: CalendarClock },
            { id: "search", label: "Tìm kiếm", Icon: Search },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab(id)}
              className="flex flex-col items-center justify-center gap-1 min-w-[64px] min-h-[44px] text-[12px] font-medium cursor-pointer"
              style={{ color: active ? "var(--accent-primary)" : "var(--text-muted)" }}
            >
              <Icon className="w-5 h-5" strokeWidth={1.5} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
