import { useEffect, useRef, useState } from "react";
import { generateLowPolyMesh, type LowPolyMesh } from "./low-poly-mesh";

export interface ShatterTriggerOptions {
  rect: DOMRect;
  cardEl: HTMLElement;
  theme: "light" | "dark";
}

interface ShatterInstance {
  id: number;
  rect: { left: number; top: number; width: number; height: number };
  mesh: LowPolyMesh;
  template: HTMLElement;
  startedAt: number;
  shardsMounted: boolean;
  containerEl: HTMLDivElement | null;
}

type ShatterListener = (instance: ShatterInstance) => void;

const listeners = new Set<ShatterListener>();
let shatterSeq = 1;

const CRACK_SWEEP_MS = 80;
const CRACK_FADE_END_MS = 180;
const SHARD_DURATION_MS = 520;
const INSTANCE_TTL_MS = 780;

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 3;
}

function easeOutQuad(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 2;
}

function buildCleanCardClone(
  cardEl: HTMLElement,
  rect: DOMRect,
  theme: "light" | "dark",
): HTMLElement {
  const clone = cardEl.cloneNode(true) as HTMLElement;
  clone.classList.remove("shatter-card-impact", "opacity-0", "invisible");
  clone.querySelectorAll(".shatter-btn-flash").forEach((el) => {
    el.classList.remove("shatter-btn-flash");
  });

  // Avoid running 20 nested backdrop-filter passes while preserving frosted aesthetic.
  clone.style.width = `${rect.width}px`;
  clone.style.height = `${rect.height}px`;
  clone.style.margin = "0";
  clone.style.boxSizing = "border-box";
  clone.style.backdropFilter = "none";
  clone.style.setProperty("-webkit-backdrop-filter", "none");
  clone.style.pointerEvents = "none";
  clone.style.transform = "none";
  clone.style.transition = "none";
  clone.style.animation = "none";
  clone.style.opacity = "1";
  clone.style.visibility = "visible";
  clone.style.background =
    theme === "dark"
      ? "linear-gradient(155deg, rgba(42, 56, 104, 0.88), rgba(24, 34, 68, 0.84))"
      : "linear-gradient(155deg, rgba(255, 255, 255, 0.9), rgba(240, 249, 255, 0.86))";
  clone.style.border = "1px solid rgba(255, 95, 126, 0.5)";
  clone.style.boxShadow = "none";

  return clone;
}

/**
 * Triggers a Low-Poly Shatter & Stardust Disintegration overlay at the exact
 * bounding box of the target card. Safe to call concurrently for multiple cards.
 */
export function triggerLowPolyShatter({
  rect,
  cardEl,
  theme,
}: ShatterTriggerOptions): void {
  if (typeof window === "undefined") return;
  if (rect.width <= 0 || rect.height <= 0) return;

  const instance: ShatterInstance = {
    id: shatterSeq++,
    rect: {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    },
    mesh: generateLowPolyMesh(rect.width, rect.height, theme),
    template: buildCleanCardClone(cardEl, rect, theme),
    startedAt: performance.now(),
    shardsMounted: false,
    containerEl: null,
  };

  for (const fn of listeners) fn(instance);
}

function mountShardsForInstance(
  instance: ShatterInstance,
  host: HTMLElement,
): void {
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = `${instance.rect.left}px`;
  container.style.top = `${instance.rect.top}px`;
  container.style.width = `${instance.rect.width}px`;
  container.style.height = `${instance.rect.height}px`;
  container.style.pointerEvents = "none";

  const fragment = document.createDocumentFragment();

  for (const shard of instance.mesh.shards) {
    const wrapper = document.createElement("div");
    wrapper.style.position = "absolute";
    wrapper.style.inset = "0";
    wrapper.style.clipPath = shard.clipPath;
    wrapper.style.transformOrigin = `${(shard.cx * 100).toFixed(2)}% ${(shard.cy * 100).toFixed(2)}%`;
    wrapper.style.willChange = "transform, opacity";
    wrapper.style.pointerEvents = "none";

    const piece = instance.template.cloneNode(true) as HTMLElement;
    wrapper.appendChild(piece);
    fragment.appendChild(wrapper);

    wrapper.animate(
      [
        {
          opacity: 1,
          transform:
            "perspective(800px) translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1)",
        },
        {
          opacity: 0,
          transform: `perspective(800px) translate3d(${shard.dx.toFixed(1)}px, ${shard.dy.toFixed(1)}px, 0px) rotateX(${shard.rotX.toFixed(1)}deg) rotateY(${shard.rotY.toFixed(1)}deg) rotateZ(${shard.rotZ.toFixed(1)}deg) scale(${shard.endScale.toFixed(2)})`,
        },
      ],
      {
        duration: SHARD_DURATION_MS,
        delay: shard.waveDelay,
        easing: "cubic-bezier(0.18, 0.76, 0.32, 1)",
        fill: "forwards",
      },
    );
  }

  container.appendChild(fragment);
  host.appendChild(container);
  instance.containerEl = container;
  instance.shardsMounted = true;
}

function drawInstanceCanvas(
  ctx: CanvasRenderingContext2D,
  instance: ShatterInstance,
  localT: number,
): void {
  const { left, top, width } = instance.rect;

  // Phase 2: luminous hairline fracture sweep from right -> left (0..180ms local)
  if (localT >= 0 && localT <= CRACK_FADE_END_MS) {
    const sweepProgress = easeOutCubic(localT / CRACK_SWEEP_MS);
    const frontX = width * (1 - sweepProgress);
    const fadeAlpha =
      localT <= CRACK_SWEEP_MS
        ? 1
        : 1 - easeOutQuad((localT - CRACK_SWEEP_MS) / (CRACK_FADE_END_MS - CRACK_SWEEP_MS));

    ctx.save();
    ctx.translate(left, top);
    ctx.lineCap = "round";
    ctx.globalAlpha = fadeAlpha;

    // Rose-pink outer glow pass
    ctx.strokeStyle = "rgba(255, 95, 126, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.shadowColor = "rgba(255, 95, 126, 0.95)";
    ctx.shadowBlur = 8;
    ctx.beginPath();

    for (const edge of instance.mesh.edges) {
      const maxX = Math.max(edge.x1, edge.x2);
      const minX = Math.min(edge.x1, edge.x2);
      if (maxX < frontX) continue;

      if (minX >= frontX) {
        ctx.moveTo(edge.x1, edge.y1);
        ctx.lineTo(edge.x2, edge.y2);
      } else {
        // Clip the edge cleanly at the propagating fracture front.
        const isP1Right = edge.x1 >= edge.x2;
        const rx = isP1Right ? edge.x1 : edge.x2;
        const ry = isP1Right ? edge.y1 : edge.y2;
        const lx = isP1Right ? edge.x2 : edge.x1;
        const ly = isP1Right ? edge.y2 : edge.y1;
        const ratio = rx === lx ? 1 : (rx - frontX) / (rx - lx);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + (lx - rx) * ratio, ry + (ly - ry) * ratio);
      }
    }
    ctx.stroke();

    // Crisp white inner core pass
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }

  // Phase 3: stardust particles drifting from fracture seams
  if (localT >= CRACK_SWEEP_MS) {
    ctx.save();
    ctx.translate(left, top);
    for (const p of instance.mesh.particles) {
      const pStart = CRACK_SWEEP_MS + p.delay;
      const elapsed = localT - pStart;
      if (elapsed < 0 || elapsed > p.life) continue;

      const progress = elapsed / p.life;
      const eased = easeOutCubic(progress);
      const px = p.x + p.vx * eased * 2.1;
      const py = p.y + p.vy * eased * 2.4;
      const twinkle = 0.8 + 0.2 * Math.sin(elapsed * 0.04 + p.x);
      const alpha = (1 - easeOutQuad(progress)) * twinkle;
      const radius = p.radius * (1 - 0.45 * progress);

      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function LowPolyShatterOverlay() {
  const [hasActive, setHasActive] = useState(false);
  const instancesRef = useRef<ShatterInstance[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shardsHostRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const handler: ShatterListener = (instance) => {
      instancesRef.current.push(instance);
      setHasActive(true);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      for (const inst of instancesRef.current) {
        inst.containerEl?.remove();
      }
      instancesRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!hasActive) return;

    const canvas = canvasRef.current;
    const host = shardsHostRef.current;
    if (!canvas || !host) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const tick = (now: number) => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      const remaining: ShatterInstance[] = [];
      for (const inst of instancesRef.current) {
        const localT = now - inst.startedAt;
        if (localT >= CRACK_SWEEP_MS && !inst.shardsMounted) {
          mountShardsForInstance(inst, host);
        }

        if (localT <= INSTANCE_TTL_MS) {
          drawInstanceCanvas(ctx, inst, localT);
          remaining.push(inst);
        } else {
          inst.containerEl?.remove();
          inst.containerEl = null;
        }
      }

      instancesRef.current = remaining;

      if (remaining.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        ctx.clearRect(0, 0, w, h);
        setHasActive(false);
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [hasActive]);

  if (!hasActive) return null;

  return (
    <div
      className="fixed inset-0 z-[90] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <div ref={shardsHostRef} className="fixed inset-0 pointer-events-none" />
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none"
      />
    </div>
  );
}
