import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
}

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  type = "button",
  style,
  ...props
}: ButtonProps) {
  const sizeClass = size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-3.5 text-[13px]";
  const variantStyle =
    variant === "primary"
      ? {
          backgroundColor: "var(--accent-primary)",
          color: "#FFFFFF",
          border: "1px solid transparent",
        }
      : variant === "danger"
        ? {
            backgroundColor: "var(--status-danger)",
            color: "#FFFFFF",
            border: "1px solid transparent",
          }
        : variant === "ghost"
          ? {
              backgroundColor: "transparent",
              color: "var(--text-secondary)",
              border: "1px solid transparent",
            }
          : {
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-primary)",
              border: "1px solid var(--border-subtle)",
            };

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed rounded-[6px] ${sizeClass} ${className}`}
      style={{ ...variantStyle, ...style }}
      {...props}
    />
  );
}
