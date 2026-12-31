import { X } from "lucide-react";
import type { ReactNode } from "react";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Modal({
  open,
  title,
  onClose,
  maxWidthClass = "max-w-md",
  children,
}: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm motion-modal-backdrop"
      style={{ backgroundColor: "rgba(10, 14, 28, 0.42)" }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidthClass} rounded-[16px] p-5 glass-sheet motion-modal-dialog`}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[16px] font-semibold" style={{ color: "var(--text-primary)" }}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[6px] cursor-pointer"
            style={{ color: "var(--text-muted)" }}
            aria-label="Đóng"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
