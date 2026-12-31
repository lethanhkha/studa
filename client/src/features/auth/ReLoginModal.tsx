import { useState } from "react";
import type { LoginResponse } from "@studa/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import {
  apiFetch,
  getClientPlatform,
  setStoredAccessToken,
} from "../../lib/api/client";

export interface ReLoginModalProps {
  open: boolean;
  defaultEmail: string;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export function ReLoginModal({
  open,
  defaultEmail,
  onClose,
  onSuccess,
}: ReLoginModalProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, platform: getClientPlatform() }),
      });
      if (res.accessToken) {
        setStoredAccessToken(res.accessToken);
      }
      setPassword("");
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập lại thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} title="Đăng nhập lại để tiếp tục đồng bộ" onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <p className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
          Toàn bộ thay đổi chưa đồng bộ vẫn đang được giữ an toàn trên thiết bị của bạn.
        </p>

        <label className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Email chủ sở hữu</span>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <label className="flex flex-col gap-1 text-[13px]">
          <span style={{ color: "var(--text-secondary)" }}>Mật khẩu</span>
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoFocus
          />
        </label>

        {error ? (
          <p className="text-[12px]" style={{ color: "var(--status-danger)" }}>
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 mt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Để sau
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Đang xác thực..." : "Đăng nhập & Đồng bộ"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
