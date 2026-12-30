import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SkywardSceneLoader } from "../../features/skyward/SkywardSceneLoader";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  showSkywardScene?: boolean;
  theme?: "light" | "dark";
  focusMode?: boolean;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  showSkywardScene = false,
  theme = "light",
  focusMode = false,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-8">
      {showSkywardScene ? (
        <div
          className="w-[300px] max-w-full h-[175px] rounded-[16px] overflow-hidden mb-5 skyward-sky-backdrop"
          style={{
            boxShadow: "var(--shadow-card)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <SkywardSceneLoader variant="mini" theme={theme} disabled={focusMode} />
        </div>
      ) : (
        <div
          className="w-11 h-11 rounded-[12px] flex items-center justify-center mb-3"
          style={{
            backgroundColor: "var(--bg-elevated)",
            color: "var(--accent-primary)",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <Icon className="w-5 h-5" strokeWidth={1.6} />
        </div>
      )}
      <h3
        className="text-[16px] font-bold tracking-[-0.01em] mb-1.5"
        style={{ color: "var(--text-primary)" }}
      >
        {title}
      </h3>
      <p
        className="text-[13px] max-w-[320px] leading-relaxed mb-5"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {action}
    </div>
  );
}
