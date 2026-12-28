import { seeded } from "./pondArt";

export type Point = { x: number; y: number };
type Brush = {
  tool: "rake" | "stylus" | "smooth" | "rings" | "bloom" | "impact";
  width?: number;
  teeth?: number;
  angleA?: number;
  angleB?: number;
  profile?: Float32Array;
  direction?: Point;
  render?: boolean;
};

function lerpAngle(a: number, b: number, t: number) {
  let diff = ((b - a + Math.PI) % (2 * Math.PI)) - Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  return a + diff * t;
}

// A height field lets a new stroke displace the old ridges. Relight only
// the patch under the rake, keeping the individual grains fixed in place.
export function sandBed(canvas: HTMLCanvasElement, pitch: number, texture = 0) {
  const { width: w, height: h } = canvas;
  const c = canvas.getContext("2d", { alpha: false })!;
  const pixels = c.createImageData(w, h);
  const height = new Int8Array(w * h);
  const original = new Int8Array(w * h);
  const grain = new Int8Array(w * h);
  const distance = new Float32Array(w * h);
  const [red, green, blue, roughness] = [
    [224, 203, 168, 28],
    [238, 232, 215, 15],
    [89, 87, 84, 43],
  ][texture];
  const random = seeded(813);
  for (let i = 0; i < grain.length; i++) {
    const v = (random() + random() - 1) * roughness;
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
        data[i * 4] = red + value;
        data[i * 4 + 1] = green + value;
        data[i * 4 + 2] = blue + value * 0.96;
        data[i * 4 + 3] = 255;
      }
    }
    c.putImageData(pixels, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
  // Carve crisp parallel tines perpendicular to the rake direction for rake
  // strokes; keep radial falloff for rings, blooms, stone impacts, and smooth.
  function sweep(
    a: Point,
    b: Point,
    {
      tool,
      width,
      teeth,
      angleA,
      angleB,
      profile,
      direction,
      render = true,
    }: Brush,
  ) {
    if (tool === "rake") {
      const dx = b.x - a.x,
        dy = b.y - a.y,
        len2 = dx * dx + dy * dy;
      const segAngle = len2 > 0.0001 ? Math.atan2(dy, dx) : (angleA ?? 0);
      const startAngle = angleA ?? segAngle;
      const endAngle = angleB ?? segAngle;
      const txA = Math.cos(startAngle),
        tyA = Math.sin(startAngle);
      const txB = Math.cos(endAngle),
        tyB = Math.sin(endAngle);
      const count = Math.max(3, teeth ?? 5);
      const outer = (count - 1) / 2;
      const edge = outer + 0.5;
      const headRadius = pitch * (edge + 0.35);
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - headRadius - 2));
      const x1 = Math.min(w, Math.ceil(Math.max(a.x, b.x) + headRadius + 2));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - headRadius - 2));
      const y1 = Math.min(h, Math.ceil(Math.max(a.y, b.y) + headRadius + 2));
      // Pressing in place embeds just the tips of the teeth.
      if (!len2) {
        for (let y = y0; y < y1; y++) {
          for (let x = x0, i = y * w + x; x < x1; x++, i++) {
            const along = ((x - a.x) * txA + (y - a.y) * tyA) / pitch;
            const across = ((y - a.y) * txA - (x - a.x) * tyA) / pitch;
            const tine = Math.round(across);
            if (Math.abs(tine) > outer) continue;
            const d = Math.hypot(along / 0.29, (across - tine) / 0.235);
            if (d >= 1.45) continue;
            const recess = Math.max(0, 1 - d * d);
            const rim = Math.max(0, 1 - Math.abs(d - 1) / 0.45);
            height[i] = Math.max(
              -115,
              Math.min(
                115,
                Math.round(
                  original[i] * (1 - 0.72 * recess) - 61 * recess + 15 * rim,
                ),
              ),
            );
          }
        }
        if (render) light(x0, y0, x1, y1);
        return;
      }
      const cap = pitch * 0.08;
      for (let y = y0; y < y1; y++) {
        for (let x = x0, i = y * w + x; x < x1; x++, i++) {
          // Signed distance between the start and end rake crossbar planes.
          // Consecutive segments share the exact boundary plane, eliminating
          // sawtooth gaps on outer curves while keeping crisp flat ends.
          const sA = (x - a.x) * txA + (y - a.y) * tyA;
          const sB = (x - b.x) * txB + (y - b.y) * tyB;
          if (sA < -cap || sB > cap) continue;
          const denom = sA - sB;
          const t = denom > 0.001 ? Math.min(1, Math.max(0, sA / denom)) : 0.5;
          const cx = a.x + dx * t,
            cy = a.y + dy * t;
          const ang = lerpAngle(startAngle, endAngle, t);
          const across = Math.abs(
            -(x - cx) * Math.sin(ang) + (y - cy) * Math.cos(ang),
          );
          const phase = across / pitch;
          if (phase > edge) continue;
          const d2 = across * across;
          // Sharp crisp outer shoulder (no wide airbrush feathering).
          const fade = Math.max(0, Math.min(1, (edge - phase) / 0.1));
          const groove = -98 * Math.cos(phase * 2 * Math.PI);
          // Slight crisp crest pushed right outside the outermost tooth.
          const ridge =
            phase > outer
              ? Math.max(0, 1 - Math.abs(phase - edge + 0.08) / 0.14) * 26
              : 0;
          // Skip interior re-writes if already carved closer to centerline.
          if (sA >= 0 && sB <= 0) {
            if (d2 >= distance[i]) continue;
            distance[i] = d2;
          } else if (d2 >= distance[i]) continue;
          height[i] = Math.round(
            Math.max(-115, Math.min(115, groove + ridge)) * fade +
              original[i] * (1 - fade),
          );
        }
      }
      if (render && x1 > x0 && y1 > y0) light(x0, y0, x1, y1);
      return;
    }
    const bloom = tool === "bloom";
    const strength = direction ? Math.hypot(direction.x, direction.y) : 0;
    const ring = tool === "rings" || bloom || tool === "impact";
    const size =
      tool === "stylus" ? 0.48 : (width ?? (tool === "smooth" ? 3.9 : 2.65));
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
        if (tool === "stylus") {
          // A single rounded tip, with the same profile at bends and end caps.
          const depth = (1 - d2 / (radius * radius)) ** 2;
          height[i] = Math.round(original[i] * (1 - depth) - 95 * depth);
          continue;
        }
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
        let fade = Math.max(0, Math.min(1, (size - phase) / 0.65));
        let groove =
          tool === "smooth" ? 0 : -95 * Math.cos(phase * 2 * Math.PI);
        if (direction) {
          // A stone compacts sand behind it and pushes a single low bank ahead.
          const forward = (u * direction.x + v * direction.y) / (d || 1);
          const edge = phase + grain[i] * 0.004;
          const lip = 0.28 + 0.22 * strength + 0.16 * forward;
          const spread = 0.31 + strength * 0.28 + forward * 0.14;
          const ridge = Math.exp(-(((edge - lip) / spread) ** 2));
          const hollow = Math.max(0, Math.min(1, (lip - edge) / (lip + 0.12)));
          groove = (38 + 36 * strength + 26 * forward) * ridge - 85 * hollow;
          fade = Math.max(
            0,
            Math.min(
              1,
              (0.87 + strength * 0.96 - forward * 0.24 - edge) / 0.64,
            ),
          );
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
    direction: Point,
    render = true,
  ) {
    sweep(stone, stone, {
      tool: "impact",
      profile: stone.profile,
      direction,
      width: 2.25,
      render,
    });
  }
  function reset(centers: Point[]) {
    height.fill(0);
    start();
    const portrait = w < h;
    let prev: Point | undefined;
    let prevAngle: number | undefined;
    for (let i = -10; i <= 110; i++) {
      const t = i / 100;
      const phase = (t - 0.22) * 2 * Math.PI;
      const s = 0.5 + 0.235 * Math.cos(phase);
      const ds = -0.235 * 2 * Math.PI * Math.sin(phase);
      const p = portrait ? { x: w * s, y: h * t } : { x: w * t, y: h * s };
      const ang = portrait ? Math.atan2(h, w * ds) : Math.atan2(h * ds, w);
      if (prev && prevAngle !== undefined)
        sweep(prev, p, {
          tool: "rake",
          teeth: 7,
          angleA: prevAngle,
          angleB: ang,
          render: false,
        });
      prev = p;
      prevAngle = ang;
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
