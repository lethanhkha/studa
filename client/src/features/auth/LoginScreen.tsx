import { BookOpen, Moon, Sun } from "lucide-react";
import { type FormEvent, type MouseEvent, useMemo, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { getGreetingForKha } from "../../lib/theme/skyward-helpers";
import { SkywardSceneLoader } from "../skyward/SkywardSceneLoader";

export interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
  theme?: "light" | "dark";
  onToggleTheme?: (event?: MouseEvent) => void;
  focusMode?: boolean;
}

export function LoginScreen({
  onLogin,
  isSubmitting,
  error,
  theme = "light",
  onToggleTheme,
  focusMode = false,
}: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const greeting = useMemo(() => getGreetingForKha(), []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onLogin(email.trim(), password);
  }

  return (
    <div className="relative min-h-full w-full overflow-hidden skyward-sky-backdrop flex items-center justify-center p-4">
      {/* Full-screen 3D Origami Sky */}
      <div className="fixed inset-0 z-0">
        <SkywardSceneLoader variant="fullscreen" theme={theme} disabled={focusMode} />
      </div>

      {/* Subtle dotted paper sheen */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(var(--dot-color) 1.25px, transparent 1.25px)",
          backgroundSize: "28px 28px",
          opacity: 0.55,
        }}
        aria-hidden="true"
      />

      {onToggleTheme ? (
        <button
          type="button"
          onClick={onToggleTheme}
          className="fixed top-4 right-4 z-20 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
          style={{
            top: "calc(1rem + env(safe-area-inset-top, 0px))",
            right: "calc(1rem + env(safe-area-inset-right, 0px))",
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-primary)",
            border: "1px solid var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
          aria-label="Đổi giao diện Sáng / Tối"
        >
          {theme === "light" ? (
            <Moon className="w-4 h-4" strokeWidth={1.75} />
          ) : (
            <Sun className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>
      ) : null}

      {/* Floating paper login card */}
      <div
        className="relative z-10 w-full max-w-[390px] rounded-[16px] p-7"
        style={{
          backgroundColor: "var(--bg-surface)",
          boxShadow: "var(--shadow-popover)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div className="paper-dog-ear" aria-hidden="true" />

        <div className="flex items-center gap-3 mb-5">
          <div
            className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
            style={{
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-primary)",
            }}
          >
            <BookOpen className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div>
            <h1
              className="text-[20px] font-bold leading-tight tracking-[-0.02em]"
              style={{ color: "var(--text-primary)" }}
            >
              Studa
            </h1>
            <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Skyward Paper Studio
            </p>
          </div>
        </div>

        <div className="mb-5">
          <h2
            className="text-[18px] font-bold tracking-[-0.02em] mb-1"
            style={{ color: "var(--text-primary)" }}
          >
            {greeting.greeting}
          </h2>
          <p className="text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {greeting.subline}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            id="studa-email"
            type="email"
            label="Email"
            placeholder="owner@studa.local"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            id="studa-password"
            type="password"
            label="Mật khẩu"
            placeholder="Nhập mật khẩu chủ sở hữu"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error ? (
            <div
              className="text-[13px] px-3 py-2 rounded-[10px]"
              style={{
                backgroundColor: "var(--coral-soft)",
                border: "1px solid var(--status-danger)",
                color: "var(--status-danger)",
              }}
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full h-10">
            {isSubmitting ? "Đang đăng nhập..." : "Mở sổ tay học tập"}
          </Button>
        </form>
      </div>
    </div>
  );
}
