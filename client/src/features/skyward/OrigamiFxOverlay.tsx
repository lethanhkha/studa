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
  rotX: number;
  rotY: number;
  rotZ: number;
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
  "polygon(0 8%, 92% 0, 100% 88%, 12% 100%)",
  "polygon(12% 0, 100% 16%, 84% 100%, 0 82%)",
  "polygon(0 20%, 86% 0, 100% 78%, 18% 100%)",
  "polygon(6% 0, 96% 12%, 82% 96%, 0 84%)",
  "polygon(16% 0, 100% 6%, 90% 92%, 0 100%)",
  "polygon(0 4%, 78% 14%, 100% 96%, 8% 88%)",
];

export function triggerPaperShred(sourceRect: DOMRect) {
  if (isMotionDisabled()) return;
  const pieces: ShredPieceFx[] = [];
  const palette = ["#F8FAFC", "#E0F2FE", "#BAE6FD", "#FFEDD5", "#FECDD3", "#FEF9C3"];

  // Layer 1: 18 small jagged paper scraps
  for (let i = 0; i < 18; i += 1) {
    const dir = i % 2 === 0 ? -1 : 1;
    const w = 10 + Math.random() * 12;
    const h = 8 + Math.random() * 11;
    const rx = sourceRect.left + Math.random() * Math.max(12, sourceRect.width - w);
    const ry = sourceRect.top + Math.random() * Math.max(12, sourceRect.height - h);

    pieces.push({
      id: fxSeq++,
      x: rx,
      y: ry,
      w,
      h,
      tx: dir * (38 + Math.random() * 140),
      ty: 64 + Math.random() * 165,
      rotX: dir * (120 + Math.random() * 240),
      rotY: -dir * (100 + Math.random() * 220),
      rotZ: dir * (60 + Math.random() * 240),
      clip: SHRED_CLIPS[i % SHRED_CLIPS.length] ?? SHRED_CLIPS[0]!,
      color: palette[i % palette.length] ?? "#FFFFFF",
      delay: Math.random() * 75,
    });
  }

  // Layer 2: 12 ultra-fine paper dust/confetti specks
  for (let i = 0; i < 12; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const size = 4 + Math.random() * 4;
    pieces.push({
      id: fxSeq++,
      x: sourceRect.left + Math.random() * Math.max(12, sourceRect.width),
      y: sourceRect.top + Math.random() * Math.max(12, sourceRect.height),
      w: size,
      h: size,
      tx: dir * (28 + Math.random() * 175),
      ty: 45 + Math.random() * 195,
      rotX: dir * (160 + Math.random() * 260),
      rotY: dir * (140 + Math.random() * 240),
      rotZ: -dir * (90 + Math.random() * 220),
      clip: "polygon(20% 0, 100% 30%, 80% 100%, 0 70%)",
      color: palette[(i + 2) % palette.length] ?? "#FFFFFF",
      delay: 25 + Math.random() * 90,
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
        }, 1220);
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
              boxShadow: "0 2px 6px rgba(15, 23, 42, 0.2)",
              "--shred-tx": `${p.tx}px`,
              "--shred-ty": `${p.ty}px`,
              "--shred-rx": `${p.rotX}deg`,
              "--shred-ry": `${p.rotY}deg`,
              "--shred-rz": `${p.rotZ}deg`,
              animationDelay: `${p.delay}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
