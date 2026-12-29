import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-10">
      <div
        className="w-10 h-10 rounded-[8px] flex items-center justify-center mb-3"
        style={{
          backgroundColor: "var(--bg-elevated)",
          color: "var(--text-muted)",
          border: "1px solid var(--border-subtle)",
        }}
      >
        <Icon className="w-5 h-5" strokeWidth={1.5} />
      </div>
      <h3 className="text-[14px] font-semibold mb-1" style={{ color: "var(--text-primary)" }}>
        {title}
      </h3>
      <p
        className="text-[13px] max-w-[280px] leading-relaxed mb-4"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {action}
    </div>
  );
}
