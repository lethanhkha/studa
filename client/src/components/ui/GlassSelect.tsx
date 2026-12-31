import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

export interface GlassSelectOption {
  value: string;
  label: string;
  badge?: string;
}

export interface GlassSelectProps {
  value: string;
  options: GlassSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel: string;
  size?: "sm" | "md";
  className?: string;
  id?: string;
}

interface PopoverPos {
  top: number;
  left: number;
  width: number;
  openUp: boolean;
}

export function GlassSelect({
  value,
  options,
  onChange,
  placeholder = "Chọn...",
  ariaLabel,
  size = "md",
  className = "",
  id,
}: GlassSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [pos, setPos] = useState<PopoverPos>({ top: 0, left: 0, width: 200, openUp: false });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((opt) => opt.value === value) ?? null;

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, 190);
    const estHeight = Math.min(options.length * 36 + 16, 260);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight + 12 && rect.top > estHeight;
    const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    setPos({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width,
      openUp,
    });
    const idx = options.findIndex((o) => o.value === value);
    setActiveIndex(idx >= 0 ? idx : 0);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleScrollOrResize = (event: Event) => {
      if (listRef.current && event.target instanceof Node && listRef.current.contains(event.target)) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(options.length - 1, prev + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const opt = options[activeIndex];
      if (opt) {
        onChange(opt.value);
      }
      setOpen(false);
    }
  }

  const heightClass = size === "sm" ? "h-8 text-[12px] px-2.5" : "h-9 text-[13px] px-3";

  return (
    <>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`${heightClass} rounded-[10px] inline-flex items-center justify-between gap-2 font-medium cursor-pointer transition-all duration-150 ${className}`}
        style={{
          backgroundColor: "var(--glass-control-bg)",
          border: `1px solid ${open ? "var(--accent-primary)" : "var(--glass-border-subtle)"}`,
          color: selected ? "var(--text-primary)" : "var(--text-muted)",
          boxShadow: open ? "0 0 0 2px var(--accent-soft)" : "none",
        }}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : "rotate-0"
          }`}
          style={{ color: "var(--text-muted)" }}
          strokeWidth={1.75}
        />
      </button>

      {open
        ? createPortal(
            <div
              ref={listRef}
              role="listbox"
              aria-label={ariaLabel}
              className="fixed z-[90] max-h-[260px] overflow-y-auto rounded-[12px] p-1.5 glass-popover motion-dropdown-open"
              style={{
                top: pos.top,
                left: pos.left,
                width: pos.width,
                transform: pos.openUp ? "translateY(-100%)" : undefined,
                transformOrigin: pos.openUp ? "bottom center" : "top center",
              }}
            >
              {options.length === 0 ? (
                <div
                  className="px-2.5 py-2 text-[12px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  Chưa có lựa chọn
                </div>
              ) : (
                options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-[8px] flex items-center justify-between gap-2 text-left text-[12px] font-medium cursor-pointer transition-colors duration-100"
                      style={{
                        backgroundColor: isSelected
                          ? "var(--glass-card-active-bg)"
                          : isHighlighted
                            ? "var(--glass-control-bg)"
                            : "transparent",
                        color: isSelected ? "var(--accent-primary)" : "var(--text-primary)",
                      }}
                    >
                      <span className="truncate flex-1">{opt.label}</span>
                      {opt.badge ? (
                        <span
                          className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                          style={{
                            backgroundColor: "var(--coral-soft)",
                            color: "var(--coral-punch)",
                          }}
                        >
                          {opt.badge}
                        </span>
                      ) : null}
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
