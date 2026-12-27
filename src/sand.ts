import { seeded } from "./pondArt";

export type Point = { x: number; y: number };
type Brush = {
  tool: "rake" | "smooth" | "rings" | "bloom" | "impact";
  width?: number;
  profile?: Float32Array;
  render?: boolean;
};

// A height field lets a new stroke displace the old ridges. Relight only
// the patch under the rake, keeping the individual grains fixed in place.
export function sandBed(canvas: HTMLCanvasElement, pitch: number) {
  const { width: w, height: h } = canvas;
  const c = canvas.getContext("2d", { alpha: false })!;
  const pixels = c.createImageData(w, h);
  const height = new Int8Array(w * h);
  const original = new Int8Array(w * h);
  const grain = new Int8Array(w * h);
  const distance = new Float32Array(w * h);
  const random = seeded(813);
  for (let i = 0; i < grain.length; i++) {
    const v = (random() + random() - 1) * 28;
    grain[i] = v + (random() < 0.045 ? -random() * 43 : 0);
  }
  function light(x0 = 0, y0 = 0, x1 = w, y1 = h) {
    const data = pixels.data;
    for (let y = y0; y < y1; y++) {
      for (let x = x0, i = y * w + x; x < x1; x++, i++) {
        const dx = height[x < w - 1 ? i + 1 : i] - height[x ? i - 1 : i];
        const dy = height[y < h - 1 ? i + w : i] - height[y ? i - w : i];
        const slope = (dx * 0.59 + dy * 0.81) * pitch * 0.034;
        const value =
          Math.max(-58, Math.min(44, slope)) + height[i] * 0.15 + grain[i];
        data[i * 4] = 224 + value;
        data[i * 4 + 1] = 203 + value;
        data[i * 4 + 2] = 168 + value * 0.96;
        data[i * 4 + 3] = 255;
      }
    }
    c.putImageData(pixels, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  // Track the nearest point along one continuous stroke so the five
  // furrows follow bends and meet in a rounded end, even on fast swipes.
  function sweep(
    a: Point,
    b: Point,
    { tool, width, profile, render = true }: Brush,
  ) {
    const bloom = tool === "bloom";
    const ring = tool === "rings" || bloom || tool === "impact";
    const size = width ?? (tool === "smooth" ? 3.9 : 2.65);
    const radius =
      pitch * size * (bloom ? 1.19 : 1) + (profile ? Math.max(...profile) : 0);
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len2 = dx * dx + dy * dy;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - radius - 2));
    const x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x) + radius + 2));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - radius - 2));
    const y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y) + radius + 2));
    for (let y = y0; y < y1; y++) {
      for (let x = x0, i = y * w + x; x < x1; x++, i++) {
        const u = x - a.x,
          v = y - a.y;
        const t = len2 ? Math.min(1, Math.max(0, (u * dx + v * dy) / len2)) : 0;
        const d2 = (u - dx * t) ** 2 + (v - dy * t) ** 2;
        if (d2 >= radius * radius || (!ring && d2 >= distance[i])) continue;
        distance[i] = d2;
        const d = Math.sqrt(d2);
        let phase = d / pitch;
        if (profile) {
          const index = Math.round(
            (Math.atan2(v, u) * profile.length) / (2 * Math.PI),
          );
          phase -= profile[(index + profile.length) % profile.length] / pitch;
        }
        if (bloom) {
          // Twist eight petals out from a circular heart.
          const petals = Math.cos(8 * Math.atan2(v, u) - phase * 0.38);
          phase /= 1 + 0.185 * petals * Math.min(1, phase * 0.38);
        }
        const fade = Math.max(0, Math.min(1, (size - phase) / 0.65));
        let groove =
          tool === "smooth" ? 0 : -95 * Math.cos(phase * 2 * Math.PI);
        if (tool === "impact") {
          // A compressed hollow, raised lip and progressively softer ridges.
          const edge = phase + grain[i] * 0.002;
          groove =
            edge < 0
              ? -115 + 22 * Math.exp(edge * 3)
              : 112 * Math.cos((edge - 0.54) * 5.25) * Math.exp(-0.24 * edge);
        }
        height[i] = Math.round(groove * fade + original[i] * (1 - fade));
      }
    }
    if (render && x1 > x0 && y1 > y0) light(x0, y0, x1, y1);
  }
  function start() {
    // Blend against the surface before this gesture, independent of how
    // many pointer samples or animation frames crossed the same pixel.
    original.set(height);
    distance.fill(Infinity);
  }
  function rings(point: Point, bloom: boolean, progress = 1, render = true) {
    sweep(point, point, {
      tool: bloom ? "bloom" : "rings",
      width: 6.65 * progress,
      render,
    });
  }
  function impact(
    stone: Point & { profile: Float32Array },
    force: number,
    progress = 1,
    render = true,
  ) {
    sweep(stone, stone, {
      tool: "impact",
      profile: stone.profile,
      width: 0.65 + (2.5 + force * 3.8) * progress,
      render,
    });
  }
  function reset(centers: Point[]) {
    height.fill(0);
    start();
    const portrait = w < h;
    let prev;
    for (let i = -10; i <= 110; i++) {
      const t = i / 100;
      const s = 0.5 + 0.235 * Math.cos((t - 0.22) * 2 * Math.PI);
      const p = portrait ? { x: w * s, y: h * t } : { x: w * t, y: h * s };
      if (prev) sweep(prev, p, { tool: "rake", width: 3.65, render: false });
      prev = p;
    }
    start();
    sweep(centers[0], centers[0], {
      tool: "rings",
      width: 10.6,
      render: false,
    });
    start();
    sweep(centers[1], centers[1], { tool: "rings", width: 8.6, render: false });
  }
  function clear() {
    height.fill(0);
  }
  return { start, sweep, rings, impact, reset, clear, refresh: light };
}
