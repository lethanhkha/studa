import type { InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, className = "", id, style, ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="text-[13px] font-medium"
          style={{ color: "var(--text-primary)" }}
        >
          {label}
        </label>
      ) : null}
      <input
        id={id}
        className={`h-10 w-full px-3 text-[14px] rounded-[6px] outline-none transition-colors ${className}`}
        style={{
          backgroundColor: "var(--bg-surface)",
          color: "var(--text-primary)",
          border: `1px solid ${error ? "var(--status-danger)" : "var(--border-subtle)"}`,
          ...style,
        }}
        {...props}
      />
      {error ? (
        <p className="text-[12px]" style={{ color: "var(--status-danger)" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
