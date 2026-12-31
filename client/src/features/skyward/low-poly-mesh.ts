export interface PolyPoint {
  x: number;
  y: number;
}

export interface LowPolyShard {
  id: string;
  clipPath: string;
  cx: number;
  cy: number;
  waveDelay: number;
  dx: number;
  dy: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  endScale: number;
}

export interface FractureEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
}

export interface StardustParticle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  delay: number;
  life: number;
  color: string;
}

export interface LowPolyMesh {
  width: number;
  height: number;
  shards: LowPolyShard[];
  edges: FractureEdge[];
  particles: StardustParticle[];
}

const GRID_COLS = 5;
const GRID_ROWS = 2;

const DARK_PALETTE = ["#FFFFFF", "#BAE6FD", "#FF5F7E", "#FDA4AF"] as const;
const LIGHT_PALETTE = ["#FFFFFF", "#FF5F7E", "#FB7185", "#7DD3FC"] as const;

/**
 * Quantize jitter onto the 0.0001 normalized grid while staying inside [-max, max].
 * Because clip paths render percentages with 2 decimals, 0.0001 normalized = 0.01%,
 * which keeps the rendered polygon vertices exact and triangle areas additive.
 */
function signedJitter(rng: () => number, max: number): number {
  const raw = (rng() * 2 - 1) * max;
  return Math.trunc(raw * 10000) / 10000;
}

function formatPercent(value: number): string {
  return (value * 100).toFixed(2);
}

function makeClipPath(points: readonly PolyPoint[]): string {
  const parts = points.map((p) => `${formatPercent(p.x)}% ${formatPercent(p.y)}%`);
  return `polygon(${parts.join(", ")})`;
}

function pickColor(palette: readonly string[], rng: () => number): string {
  const index = Math.min(palette.length - 1, Math.floor(rng() * palette.length));
  return palette[index] ?? "#FFFFFF";
}

export function generateLowPolyMesh(
  width: number,
  height: number,
  theme: "light" | "dark",
  rng: () => number = Math.random,
): LowPolyMesh {
  const stepX = 1 / GRID_COLS;
  const stepY = 1 / GRID_ROWS;

  // 6 x 3 vertices in normalized [0, 1].
  const vertices: PolyPoint[][] = [];
  for (let row = 0; row <= GRID_ROWS; row += 1) {
    const rowVertices: PolyPoint[] = [];
    for (let col = 0; col <= GRID_COLS; col += 1) {
      let x = col * stepX;
      let y = row * stepY;

      const isCorner =
        (row === 0 || row === GRID_ROWS) && (col === 0 || col === GRID_COLS);
      const isHorizontalEdge = (row === 0 || row === GRID_ROWS) && !isCorner;
      const isVerticalEdge = (col === 0 || col === GRID_COLS) && !isCorner;
      const isInterior = row > 0 && row < GRID_ROWS && col > 0 && col < GRID_COLS;

      if (isHorizontalEdge) {
        // Slide along the top/bottom edge.
        x += signedJitter(rng, 0.18 * stepX);
      } else if (isVerticalEdge) {
        // Slide along the left/right edge.
        y += signedJitter(rng, 0.18 * stepY);
      } else if (isInterior) {
        x += signedJitter(rng, 0.28 * stepX);
        y += signedJitter(rng, 0.28 * stepY);
      }
      // Corners are pinned.

      rowVertices.push({ x, y });
    }
    vertices.push(rowVertices);
  }

  const vertexAt = (row: number, col: number): PolyPoint => {
    const v = vertices[row]?.[col];
    if (!v) throw new Error(`Missing grid vertex at (${row}, ${col})`);
    return v;
  };

  // Split each of the 10 cells into 2 triangles -> 20 shards.
  const shards: LowPolyShard[] = [];
  let shardIndex = 0;
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const tl = vertexAt(row, col);
      const tr = vertexAt(row, col + 1);
      const bl = vertexAt(row + 1, col);
      const br = vertexAt(row + 1, col + 1);

      const triangles: readonly (readonly PolyPoint[])[] = [
        [tl, tr, br],
        [tl, br, bl],
      ];

      for (const tri of triangles) {
        const a = tri[0];
        const b = tri[1];
        const c = tri[2];
        if (!a || !b || !c) throw new Error("Incomplete triangle");
        const cx = (a.x + b.x + c.x) / 3;
        const cy = (a.y + b.y + c.y) / 3;

        const magnitude = 35 + rng() * 100;
        // Outward/right bias: right-half shards prefer positive dx,
        // left-half shards sit near neutral with slight rightward lean.
        const positiveChance = cx >= 0.5 ? 0.72 : 0.42;
        const direction = rng() < positiveChance ? 1 : -1;
        const dx = direction * magnitude;
        const dy = -45 + rng() * 130;

        shards.push({
          id: `shard-${shardIndex}`,
          clipPath: makeClipPath(tri),
          cx,
          cy,
          waveDelay: Math.round((1 - cx) * 140),
          dx,
          dy,
          rotX: (rng() * 2 - 1) * 45,
          rotY: (rng() * 2 - 1) * 45,
          rotZ: (rng() * 2 - 1) * 45,
          endScale: 0.3 + rng() * 0.2,
        });
        shardIndex += 1;
      }
    }
  }

  // Deduplicated interior grid edges in pixels.
  const edgeMap = new Map<string, FractureEdge>();
  const addEdge = (a: PolyPoint, b: PolyPoint): void => {
    const x1 = a.x * width;
    const y1 = a.y * height;
    const x2 = b.x * width;
    const y2 = b.y * height;
    const key = `${Math.min(x1, x2).toFixed(4)},${Math.min(y1, y2).toFixed(4)}|${Math.max(x1, x2).toFixed(4)},${Math.max(y1, y2).toFixed(4)}`;
    if (edgeMap.has(key)) return;
    edgeMap.set(key, { x1, y1, x2, y2, midX: (x1 + x2) / 2 });
  };

  // Horizontal interior edges (between the two rows of cells).
  for (let col = 0; col < GRID_COLS; col += 1) {
    addEdge(vertexAt(1, col), vertexAt(1, col + 1));
  }
  // Vertical interior edges (shared by neighbouring cells within each row).
  for (let row = 0; row < GRID_ROWS; row += 1) {
    for (let col = 1; col < GRID_COLS; col += 1) {
      addEdge(vertexAt(row, col), vertexAt(row + 1, col));
    }
  }

  const edges = [...edgeMap.values()].sort((a, b) => b.midX - a.midX);

  // 30 stardust particles sampled along interior edges.
  const palette = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  const particles: StardustParticle[] = [];
  for (let i = 0; i < 30; i += 1) {
    const fallback = edges[0];
    if (!fallback) break;
    const edgeIdx = Math.min(edges.length - 1, Math.floor(rng() * edges.length));
    const edge = edges[edgeIdx] ?? fallback;
    const t = rng();
    const x = edge.x1 + (edge.x2 - edge.x1) * t;
    const y = edge.y1 + (edge.y2 - edge.y1) * t;
    const normX = width === 0 ? 0 : x / width;

    particles.push({
      x,
      y,
      radius: 1.5 + rng() * 1.5,
      vx: (rng() * 2 - 1) * 24,
      vy: -8 - rng() * 24,
      delay: Math.round((1 - normX) * 140),
      life: 420 + rng() * 140,
      color: pickColor(palette, rng),
    });
  }

  return { width, height, shards, edges, particles };
}
