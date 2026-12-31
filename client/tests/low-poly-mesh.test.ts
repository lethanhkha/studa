import { describe, expect, it } from "vitest";
import { generateLowPolyMesh } from "../src/features/skyward/low-poly-mesh";

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parsePolygon(clipPath: string): Array<{ x: number; y: number }> {
  const match = /^polygon\((.+)\)$/.exec(clipPath);
  expect(match).not.toBeNull();
  const body = match?.[1] ?? "";
  const parts = body.split(",").map((part) => part.trim());
  return parts.map((part) => {
    const point = /^(\d+\.\d{2})% (\d+\.\d{2})%$/.exec(part);
    expect(point).not.toBeNull();
    return {
      x: Number(point?.[1] ?? "0") / 100,
      y: Number(point?.[2] ?? "0") / 100,
    };
  });
}

function triangleArea(points: Array<{ x: number; y: number }>): number {
  const [a, b, c] = points;
  if (!a || !b || !c) return 0;
  return (
    Math.abs(
      a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y),
    ) / 2
  );
}

describe("generateLowPolyMesh", () => {
  const width = 1200;
  const height = 800;

  it("generates 20 shards with valid geometry and bounded animation params", () => {
    const mesh = generateLowPolyMesh(width, height, "dark", mulberry32(42));
    expect(mesh.shards).toHaveLength(20);
    expect(mesh.particles.length).toBeGreaterThanOrEqual(25);
    expect(mesh.particles.length).toBeLessThanOrEqual(35);
    expect(mesh.edges.length).toBeGreaterThan(0);

    let totalArea = 0;
    for (const shard of mesh.shards) {
      const points = parsePolygon(shard.clipPath);
      expect(points).toHaveLength(3);
      for (const p of points) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(1);
      }
      totalArea += triangleArea(points);

      expect(shard.waveDelay).toBeGreaterThanOrEqual(0);
      expect(shard.waveDelay).toBeLessThanOrEqual(140);
      expect(shard.rotX).toBeGreaterThanOrEqual(-45);
      expect(shard.rotX).toBeLessThanOrEqual(45);
      expect(shard.rotY).toBeGreaterThanOrEqual(-45);
      expect(shard.rotY).toBeLessThanOrEqual(45);
      expect(shard.rotZ).toBeGreaterThanOrEqual(-45);
      expect(shard.rotZ).toBeLessThanOrEqual(45);
      expect(shard.endScale).toBeGreaterThanOrEqual(0.3);
      expect(shard.endScale).toBeLessThanOrEqual(0.5);
    }

    expect(Math.abs(totalArea - 1)).toBeLessThanOrEqual(1e-6);

    const rightMost = mesh.shards.reduce((best, s) => (s.cx > best.cx ? s : best));
    const leftMost = mesh.shards.reduce((best, s) => (s.cx < best.cx ? s : best));
    expect(rightMost.waveDelay).toBeLessThan(leftMost.waveDelay);

    for (const particle of mesh.particles) {
      expect(particle.radius).toBeGreaterThanOrEqual(1.5);
      expect(particle.radius).toBeLessThanOrEqual(3.0);
    }
  });

  it("is deterministic with a seeded rng and keeps edges sorted by midX desc", () => {
    const a = generateLowPolyMesh(width, height, "light", mulberry32(7));
    const b = generateLowPolyMesh(width, height, "light", mulberry32(7));
    expect(a).toEqual(b);
    const sorted = [...a.edges].sort((e1, e2) => e2.midX - e1.midX);
    expect(a.edges).toEqual(sorted);
  });
});
