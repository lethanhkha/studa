import { useEffect, useState, type CSSProperties } from "react";

interface FlyingPaperFx {
  id: number;
  kind: "trash" | "restore";
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  rot: number;
}

type FxListener = { type: "fly"; payload: Omit<FlyingPaperFx, "id"> };

const listeners = new Set<(event: FxListener) => void>();
let fxSeq = 1;

function isMotionDisabled(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.focusMode === "true") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function pulseElement(el: HTMLElement | null, className: string, delayMs: number, clearMs: number) {
  if (!el) return;
  window.setTimeout(() => {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    window.setTimeout(() => el.classList.remove(className), clearMs);
  }, delayMs);
}

function hasValidRect(rect?: DOMRect | null): rect is DOMRect {
  return Boolean(rect && rect.width > 0 && rect.height > 0);
}

export function findVisibleTarget(selector: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(selector);
  for (const node of nodes) {
    if (hasValidRect(node.getBoundingClientRect())) return node;
  }
  return null;
}

export function triggerFlyToTrash(sourceRect?: DOMRect | null) {
  if (isMotionDisabled()) return;
  const target = findVisibleTarget('[data-trash-target="true"]');
  if (!target) return;
  const tRect = target.getBoundingClientRect();
  const sX = hasValidRect(sourceRect)
    ? sourceRect.left + sourceRect.width * 0.5
    : window.innerWidth * 0.5;
  const sY = hasValidRect(sourceRect)
    ? sourceRect.top + sourceRect.height * 0.45
    : window.innerHeight * 0.45;
  const eX = tRect.left + tRect.width * 0.5;
  const eY = tRect.top + tRect.height * 0.5;

  const event: FxListener = {
    type: "fly",
    payload: {
      kind: "trash",
      startX: sX,
      startY: sY,
      dx: eX - sX,
      dy: eY - sY,
      rot: -270,
    },
  };
  for (const fn of listeners) fn(event);
  pulseElement(target, "motion-trash-wiggle", 780, 480);
}

export function triggerFlyRestore(
  sourceRect?: DOMRect | null,
  targetSubjectId?: string | null,
) {
  if (isMotionDisabled()) return;

  let targetEl: HTMLElement | null = targetSubjectId
    ? findVisibleTarget(`[data-subject-id="${targetSubjectId}"]`)
    : null;
  if (!targetEl) {
    targetEl = findVisibleTarget('[data-subjects-target="true"]');
  }

  const tRect = targetEl?.getBoundingClientRect();
  const sX = hasValidRect(sourceRect)
    ? sourceRect.left + sourceRect.width * 0.45
    : window.innerWidth * 0.5;
  const sY = hasValidRect(sourceRect)
    ? sourceRect.top + sourceRect.height * 0.5
    : window.innerHeight * 0.5;
  const eX = tRect
    ? tRect.width <= 120
      ? tRect.left + tRect.width * 0.5
      : tRect.left + Math.min(tRect.width * 0.45, 96)
    : 120;
  const eY = tRect ? tRect.top + tRect.height * 0.5 : 260;

  const event: FxListener = {
    type: "fly",
    payload: {
      kind: "restore",
      startX: sX,
      startY: sY,
      dx: eX - sX,
      dy: eY - sY,
      rot: 240,
    },
  };
  for (const fn of listeners) fn(event);
  pulseElement(targetEl, "motion-subject-pulse", 780, 560);
}

export function OrigamiFxOverlay() {
  const [flyers, setFlyers] = useState<FlyingPaperFx[]>([]);

  useEffect(() => {
    const handler = (event: FxListener) => {
      const id = fxSeq++;
      setFlyers((prev) => [...prev, { ...event.payload, id }]);
      window.setTimeout(() => {
        setFlyers((prev) => prev.filter((item) => item.id !== id));
      }, 940);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (flyers.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[85] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {flyers.map((f) => (
        <div
          key={f.id}
          className="fixed w-[42px] h-[42px] rounded-[10px] overflow-hidden motion-fly-paper"
          style={
            {
              left: f.startX,
              top: f.startY,
              background:
                f.kind === "trash"
                  ? "linear-gradient(135deg, rgba(255, 126, 98, 0.95) 0%, rgba(225, 29, 72, 0.88) 100%)"
                  : "linear-gradient(135deg, rgba(125, 211, 252, 0.96) 0%, rgba(37, 99, 235, 0.9) 100%)",
              border: "1.5px solid rgba(255, 255, 255, 0.78)",
              boxShadow:
                f.kind === "trash"
                  ? "0 10px 24px rgba(225, 29, 72, 0.35)"
                  : "0 10px 24px rgba(37, 99, 235, 0.38)",
              "--fx-dx": `${f.dx}px`,
              "--fx-dy": `${f.dy}px`,
              "--fx-rot": `${f.rot}deg`,
            } as CSSProperties
          }
        >
          <span
            className="absolute top-0 right-0 w-0 h-0"
            style={{
              borderStyle: "solid",
              borderWidth: "0 12px 12px 0",
              borderColor: "transparent rgba(255, 255, 255, 0.65) transparent transparent",
            }}
          />
        </div>
      ))}
    </div>
  );
}
