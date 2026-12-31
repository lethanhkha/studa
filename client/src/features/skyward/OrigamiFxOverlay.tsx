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

interface ShredPieceFx {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  tx: number;
  ty: number;
  rot: number;
  clip: string;
  color: string;
  delay: number;
}

type FxListener =
  | { type: "fly"; payload: Omit<FlyingPaperFx, "id"> }
  | { type: "shred"; pieces: ShredPieceFx[] };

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

export function triggerFlyToTrash(sourceRect?: DOMRect | null) {
  if (isMotionDisabled()) return;
  const target = document.querySelector<HTMLElement>('[data-trash-target="true"]');
  if (!target) return;
  const tRect = target.getBoundingClientRect();
  const sX = sourceRect ? sourceRect.left + sourceRect.width * 0.5 : window.innerWidth * 0.5;
  const sY = sourceRect ? sourceRect.top + sourceRect.height * 0.45 : window.innerHeight * 0.45;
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

  let targetEl: HTMLElement | null = null;
  if (targetSubjectId) {
    const candidate = document.querySelector<HTMLElement>(
      `[data-subject-id="${targetSubjectId}"]`,
    );
    if (candidate) {
      const cRect = candidate.getBoundingClientRect();
      if (cRect.width > 0 && cRect.height > 0) {
        targetEl = candidate;
      }
    }
  }
  if (!targetEl) {
    targetEl = document.querySelector<HTMLElement>('[data-subjects-target="true"]');
  }

  const tRect = targetEl?.getBoundingClientRect();
  const sX = sourceRect ? sourceRect.left + sourceRect.width * 0.45 : window.innerWidth * 0.5;
  const sY = sourceRect ? sourceRect.top + sourceRect.height * 0.5 : window.innerHeight * 0.5;
  const eX = tRect ? tRect.left + Math.min(tRect.width * 0.45, 96) : 120;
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

const SHRED_CLIPS = [
  "polygon(0 0, 100% 8%, 92% 100%, 4% 92%)",
  "polygon(8% 0, 96% 4%, 100% 94%, 0 100%)",
  "polygon(0 12%, 94% 0, 100% 88%, 6% 100%)",
  "polygon(4% 0, 100% 6%, 88% 100%, 0 86%)",
];

export function triggerPaperShred(sourceRect: DOMRect) {
  if (isMotionDisabled()) return;
  const count = 8;
  const pieces: ShredPieceFx[] = [];
  const palette = ["#F8FAFC", "#E0F2FE", "#BAE6FD", "#FFEDD5", "#FECDD3"];
  const stripW = Math.max(18, sourceRect.width / count);

  for (let i = 0; i < count; i += 1) {
    const dir = i % 2 === 0 ? -1 : 1;
    pieces.push({
      id: fxSeq++,
      x: sourceRect.left + i * stripW,
      y: sourceRect.top + (Math.random() - 0.5) * 6,
      w: stripW * 0.92,
      h: Math.min(72, Math.max(36, sourceRect.height * 0.85)),
      tx: dir * (48 + Math.random() * 115) + (i - count / 2) * 18,
      ty: 96 + Math.random() * 150,
      rot: dir * (45 + Math.random() * 150),
      clip: SHRED_CLIPS[i % SHRED_CLIPS.length] ?? SHRED_CLIPS[0]!,
      color: palette[i % palette.length] ?? "#FFFFFF",
      delay: Math.random() * 55,
    });
  }
  const event: FxListener = { type: "shred", pieces };
  for (const fn of listeners) fn(event);
}

export function OrigamiFxOverlay() {
  const [flyers, setFlyers] = useState<FlyingPaperFx[]>([]);
  const [shreds, setShreds] = useState<ShredPieceFx[]>([]);

  useEffect(() => {
    const handler = (event: FxListener) => {
      if (event.type === "fly") {
        const id = fxSeq++;
        setFlyers((prev) => [...prev, { ...event.payload, id }]);
        window.setTimeout(() => {
          setFlyers((prev) => prev.filter((item) => item.id !== id));
        }, 940);
      } else {
        const ids = new Set(event.pieces.map((p) => p.id));
        setShreds((prev) => [...prev, ...event.pieces]);
        window.setTimeout(() => {
          setShreds((prev) => prev.filter((item) => !ids.has(item.id)));
        }, 1050);
      }
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (flyers.length === 0 && shreds.length === 0) return null;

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
          {/* Small folded origami corner (no text) */}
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

      {shreds.map((p) => (
        <div
          key={p.id}
          className="fixed motion-shred-strip"
          style={
            {
              left: p.x,
              top: p.y,
              width: p.w,
              height: p.h,
              backgroundColor: p.color,
              clipPath: p.clip,
              boxShadow: "0 4px 10px rgba(15, 23, 42, 0.22)",
              "--shred-tx": `${p.tx}px`,
              "--shred-ty": `${p.ty}px`,
              "--shred-rot": `${p.rot}deg`,
              animationDelay: `${p.delay}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
