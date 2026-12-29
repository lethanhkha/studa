import { BookOpen } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

export interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

export function LoginScreen({ onLogin, isSubmitting, error }: LoginScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onLogin(email.trim(), password);
  }

  return (
    <div
      className="min-h-full flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--bg-canvas)" }}
    >
      <div
        className="w-full max-w-sm rounded-[8px] p-6"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2.5 mb-5">
          <div
            className="w-8 h-8 rounded-[6px] flex items-center justify-center"
            style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-primary)" }}
          >
            <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h1
              className="text-[18px] font-bold leading-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Studa
            </h1>
            <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
              Ghi chú học tập cá nhân
            </p>
          </div>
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
              className="text-[13px] px-3 py-2 rounded-[6px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                border: "1px solid var(--status-danger)",
                color: "var(--status-danger)",
              }}
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <Button type="submit" variant="primary" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </Button>
        </form>
      </div>
    </div>
  );
}
