import { useEffect, useState, type CSSProperties } from "react";

interface BurstParticle {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  color: string;
  shape: "star" | "plane";
}

const COLORS = ["#2563EB", "#FF6B4A", "#FACC15", "#10B981", "#0EA5E9"];

export function OrigamiCelebration() {
  const [particles, setParticles] = useState<BurstParticle[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ x?: number; y?: number }>;
      const originX = custom.detail?.x ?? window.innerWidth / 2;
      const originY = custom.detail?.y ?? window.innerHeight / 2;
      const batchId = `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;

      const created: BurstParticle[] = Array.from({ length: 14 }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / 14 + (Math.random() - 0.5) * 0.35;
        const dist = 54 + Math.random() * 68;
        return {
          id: `${batchId}-${idx}`,
          x: originX,
          y: originY,
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist - 22,
          rot: (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 260),
          color: COLORS[idx % COLORS.length]!,
          shape: idx % 3 === 0 ? "plane" : "star",
        };
      });

      setParticles((prev) => [...prev, ...created]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => !p.id.startsWith(batchId)));
      }, 1250);
    };

    window.addEventListener("studa:celebrate", handler);
    return () => window.removeEventListener("studa:celebrate", handler);
  }, []);

  if (particles.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[100] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="origami-particle fixed"
          style={
            {
              left: p.x - 8,
              top: p.y - 8,
              "--burst-x": `${p.dx.toFixed(1)}px`,
              "--burst-y": `${p.dy.toFixed(1)}px`,
              "--burst-rot": `${p.rot.toFixed(0)}deg`,
            } as CSSProperties
          }
        >
          {p.shape === "plane" ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M2 12L22 3L13 21L10 14L2 12Z" fill={p.color} />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
                fill={p.color}
              />
            </svg>
          )}
        </span>
      ))}
    </div>
  );
}
