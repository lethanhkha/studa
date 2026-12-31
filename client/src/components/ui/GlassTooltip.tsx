import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface GlassTooltipProps {
  label: string;
  side?: "top" | "bottom";
  children: ReactNode;
}

interface TooltipCoords {
  top: number;
  left: number;
  openTop: boolean;
}

export function GlassTooltip({
  label,
  side = "top",
  children,
}: GlassTooltipProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords>({ top: 0, left: 0, openTop: true });

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function show() {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const openTop = side === "top" ? rect.top > 40 : window.innerHeight - rect.bottom < 40;
      const centerX = rect.left + rect.width * 0.5;
      const clampedX = Math.max(60, Math.min(centerX, window.innerWidth - 60));
      setCoords({
        top: openTop ? rect.top - 7 : rect.bottom + 7,
        left: clampedX,
        openTop,
      });
      setVisible(true);
    }, 160);
  }

  function hide() {
    clearTimer();
    setVisible(false);
  }

  useEffect(() => () => clearTimer(), []);

  return (
    <>
      <span
        ref={triggerRef}
        className="inline-flex shrink-0"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={hide}
      >
        {children}
      </span>

      {visible && label
        ? createPortal(
            <div
              role="tooltip"
              className="fixed z-[95] pointer-events-none px-2.5 py-1 rounded-[8px] text-[11px] font-semibold whitespace-nowrap glass-popover motion-dropdown-open"
              style={{
                top: coords.top,
                left: coords.left,
                transform: coords.openTop
                  ? "translate(-50%, -100%)"
                  : "translate(-50%, 0)",
                color: "var(--text-primary)",
              }}
            >
              {label}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
