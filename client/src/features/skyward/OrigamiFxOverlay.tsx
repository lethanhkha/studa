import { useEffect, useState, type CSSProperties } from "react";

interface FlyingPaperFx {
  id: number;
  kind: "trash" | "restore";
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  rot: number;
  label: string;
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

function pulseTrashIcon() {
  window.setTimeout(() => {
    const el = document.querySelector<HTMLElement>('[data-trash-target="true"]');
    if (!el) return;
    el.classList.remove("motion-trash-wiggle");
    void el.offsetWidth;
    el.classList.add("motion-trash-wiggle");
    window.setTimeout(() => el.classList.remove("motion-trash-wiggle"), 460);
  }, 460);
}

export function triggerFlyToTrash(sourceRect?: DOMRect | null, label = "Ghi chú") {
  if (isMotionDisabled()) return;
  const target = document.querySelector<HTMLElement>('[data-trash-target="true"]');
  if (!target) return;
  const tRect = target.getBoundingClientRect();
  const sX = sourceRect ? sourceRect.left + sourceRect.width * 0.5 : window.innerWidth * 0.5;
  const sY = sourceRect ? sourceRect.top + sourceRect.height * 0.4 : window.innerHeight * 0.4;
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
      rot: -220,
      label,
    },
  };
  for (const fn of listeners) fn(event);
  pulseTrashIcon();
}

export function triggerFlyRestore(sourceRect?: DOMRect | null, label = "Khôi phục") {
  if (isMotionDisabled()) return;
  const target = document.querySelector<HTMLElement>('[data-subjects-target="true"]');
  const tRect = target?.getBoundingClientRect();
  const sX = sourceRect ? sourceRect.left + sourceRect.width * 0.45 : window.innerWidth * 0.5;
  const sY = sourceRect ? sourceRect.top + sourceRect.height * 0.5 : window.innerHeight * 0.5;
  const eX = tRect ? tRect.left + tRect.width * 0.5 : 120;
  const eY = tRect ? tRect.top + Math.min(120, tRect.height * 0.5) : 260;

  const event: FxListener = {
    type: "fly",
    payload: {
      kind: "restore",
      startX: sX,
      startY: sY,
      dx: eX - sX,
      dy: eY - sY,
      rot: 180,
      label,
    },
  };
  for (const fn of listeners) fn(event);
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
      tx: dir * (45 + Math.random() * 110) + (i - count / 2) * 18,
      ty: 90 + Math.random() * 140,
      rot: dir * (40 + Math.random() * 140),
      clip: SHRED_CLIPS[i % SHRED_CLIPS.length] ?? SHRED_CLIPS[0]!,
      color: palette[i % palette.length] ?? "#FFFFFF",
      delay: Math.random() * 45,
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
        }, 620);
      } else {
        const ids = new Set(event.pieces.map((p) => p.id));
        setShreds((prev) => [...prev, ...event.pieces]);
        window.setTimeout(() => {
          setShreds((prev) => prev.filter((item) => !ids.has(item.id)));
        }, 760);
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
          className="fixed px-3 py-2 rounded-[10px] text-[11px] font-semibold truncate max-w-[160px] motion-fly-paper"
          style={
            {
              left: f.startX,
              top: f.startY,
              background:
                f.kind === "trash"
                  ? "rgba(251, 113, 133, 0.88)"
                  : "rgba(56, 189, 248, 0.9)",
              color: "#FFFFFF",
              border: "1px solid rgba(255,255,255,0.6)",
              boxShadow: "0 10px 26px rgba(15, 23, 42, 0.28)",
              "--fx-dx": `${f.dx}px`,
              "--fx-dy": `${f.dy}px`,
              "--fx-rot": `${f.rot}deg`,
            } as CSSProperties
          }
        >
          {f.label}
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
