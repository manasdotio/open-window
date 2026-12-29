import { haze, layer, oval, paintBed, paintGarden, seeded } from "./pondArt";
import { spawnKoi, swim, type Koi, type Point } from "./koi";
import { paintKoi } from "./koiArt";
import type { TouchHandlers } from "./pondGestures";
import { WaterTouch, refract } from "./waterTouch";

import { makeShoals } from "./shoals";
import { paintWillow } from "./pondArt";
import { rockyShore } from "./shore";
import { skyPond } from "./skyPond";
import { seasonalParticles } from "./particles";
import { frameLimiter } from "./frameRate";

export interface PondState {
  climate: import("./preferences").Climate;
  population: number;
  schools: number;
  banks: number;
  rain: boolean;
  period: string;
  paused: boolean;
}

function caustics() {
  // Draw the light gathered between moving patches of water.
  const c = layer(512, 512),
    rand = seeded(115);
  const positions = Array.from({ length: 84 }, () => [
    rand() * 512,
    rand() * 512,
  ]);
  // Distance wraps at the tile seams. From a cell's center to any pixel,
  // two sites can close their gap by at most the cell's diagonal.
  function distanceSquared(p: number[], x: number, y: number) {
    const dx = Math.abs(p[0] - x),
      dy = Math.abs(p[1] - y);
    return Math.min(dx, 512 - dx) ** 2 + Math.min(dy, 512 - dy) ** 2;
  }
  const cell = 16,
    cols = 512 / cell;
  const nearby = Array.from({ length: cols * cols }, (_, i) => {
    const x = ((i % cols) + 0.5) * cell,
      y = (Math.floor(i / cols) + 0.5) * cell;
    let first = Infinity,
      second = Infinity;
    for (const p of positions) {
      const d = distanceSquared(p, x, y);
      if (d < first) {
        second = first;
        first = d;
      } else if (d < second) second = d;
    }
    const limit = (Math.sqrt(second) + cell * Math.SQRT2) ** 2;
    return positions.filter((p) => distanceSquared(p, x, y) <= limit);
  });
  const pixels = c.createImageData(512, 512);
  for (let j = 0; j < 512; j++) {
    for (let i = 0; i < 512; i++) {
      const x =
        i + 12 * Math.sin(j * 0.037 + i * 0.0245) + 4 * Math.sin(j * 0.086);
      const y = j + 15 * Math.cos(i * 0.03681 + j * 0.01227);
      let closest = Infinity,
        second = Infinity;
      const col = Math.floor((x + 512) / cell) % cols;
      const row = Math.floor((y + 512) / cell) % cols;
      for (const p of nearby[row * cols + col]) {
        const distance = distanceSquared(p, x, y);
        if (distance < closest) {
          second = closest;
          closest = distance;
        } else if (distance < second) second = distance;
      }
      const index = (i + j * 512) * 4;
      pixels.data[index] = 170;
      pixels.data[index + 1] = 245;
      pixels.data[index + 2] = 215;
      pixels.data[index + 3] =
        Math.max(0, 1 - (Math.sqrt(second) - Math.sqrt(closest)) / 6) ** 2 *
        130;
    }
  }
  c.putImageData(pixels, 0, 0);
  return c.canvas;
}
let causticTile: HTMLCanvasElement | undefined;
// The broad shadows move but their soft falloff never changes.
const glows = new Map<string, HTMLCanvasElement>();
function drawGlow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  let image = glows.get(color);
  if (!image) {
    const tile = layer(256, 256);
    haze(tile, 128, 128, 128, color);
    image = tile.canvas;
    glows.set(color, image);
  }
  c.drawImage(image, x - r, y - r, 2 * r, 2 * r);
}
export type PondView = PondState & {
  width: number;
  height: number;
  ratio: number;
  reduced: boolean;
  active: boolean;
};
export type PondInput =
  | { type: "state"; view: PondView }
  | { type: "feed" }
  | { type: "press"; point: Point }
  | { type: "tap" | "drag"; point: Point; flag: boolean };
export type PondOutput =
  | { type: "ready" }
  | { type: "pick"; name: string }
  | { type: "splash"; x: number; strength: number };

export function createPond(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  view: PondView,
  send: (event: PondOutput) => void,
) {
  // Both contexts implement the same drawing operations used by the pond.
  const c = canvas.getContext("2d", {
    alpha: false,
  }) as CanvasRenderingContext2D;
  const pondSplash = (x: number, strength: number) =>
    send({ type: "splash", x, strength });
  let w = 0,
    h = 0,
    scale = 1,
    dpr = 1;
  let bed: HTMLCanvasElement,
    garden: HTMLCanvasElement,
    fish: Koi[] = [];
  let shoals: ReturnType<typeof makeShoals>,
    willow: HTMLCanvasElement | undefined;
  let banks = view.banks;
  let sky: ReturnType<typeof skyPond> | undefined;
  function paintScene() {
    wake.clear();
    willow = banks === 2 ? paintWillow(scale) : undefined;
    sky = banks === 3 ? skyPond(w, h, scale) : undefined;
    if (sky) {
      return;
    }
    bed = paintBed(w, h, scale, banks);
    garden =
      banks === 1
        ? paintGarden(w, h, scale)
        : rockyShore(w, h, scale, banks === 0);
  }
  const pattern = c.createPattern((causticTile ??= caustics()), "repeat")!;
  type Ripple = Point & { age: number; size: number };
  type Food = Point & { age: number };
  const rings: Ripple[] = [],
    food: Food[] = [];
  let selected: { name: string; until: number } | undefined;
  let lead: (Point & { until: number }) | undefined;
  let interested: Koi[] = [];
  function investigate(p: Point, drag: boolean) {
    const distance = (k: Koi) => Math.hypot(p.x - k.x, p.y - k.y);
    interested = fish
      .filter(
        (k) =>
          !k.startle &&
          !k.eaten &&
          (!drag || k.curiosity > 0.62) &&
          distance(k) < scale * (115 + 290 * k.curiosity),
      )
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, drag ? 2 : 1);
  }
  let disturbance: (Point & { until: number }) | undefined;
  const wake = new WaterTouch();
  const waterScale = () => Math.max(0.78, scale);
  function touchWater(p: Point, start: boolean, power = 1) {
    if (view.reduced) return;
    wake.touch(p.x / waterScale(), p.y / waterScale(), time, start, power);
    changed = true;
  }
  let call: (Point & { until: number }) | undefined;
  const rand = seeded(55);
  const particles = seasonalParticles(seeded(231));
  let wetness = Number(view.rain);
  let time = 0,
    last = -100,
    frame = 0,
    active = view.active,
    changed = true;
  function resize() {
    if (!active) return;
    if (!view.width || !view.height) return;
    if (view.width === w && view.height === h) return;
    const oldW = w,
      oldH = h;
    w = view.width;
    h = view.height;
    scale = Math.max(0.59, Math.min(1.4, Math.sqrt((w * h) / 950000)));
    dpr = Math.min(view.ratio, 1.6, 2050 / w);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintScene();
    shoals = makeShoals(w, h, scale);
    lead = undefined;
    disturbance = undefined;
    if (oldW && oldH) {
      for (const p of [
        ...food,
        ...rings,
        ...fish,
        ...fish.flatMap((f) => f.spine),
      ]) {
        p.x *= w / oldW;
        p.y *= h / oldH;
      }
      if (call) {
        call.x *= w / oldW;
        call.y *= h / oldH;
      }
      const newSchool = spawnKoi(w, h, scale, view.population);
      fish = newSchool.map((k) => {
        const existing = fish.find((f) => f.name === k.name);
        return existing ? { ...existing, length: k.length } : k;
      });
      if (call) investigate(call, false);
    } else fish = spawnKoi(w, h, scale, view.population);
    changed = true;
  }
  resize();
  function ripple(x: number, y: number, size: number) {
    if (rings.length > 110) rings.shift();
    rings.push({ x, y, age: 0, size });
  }
  function interact(x: number, y: number, feed: boolean) {
    pondSplash(x / w, feed ? 0.85 : 0.6);
    disturbance = { x, y, until: time + 0.52 };
    lead = undefined;
    selected = undefined;
    if (feed) touchWater({ x, y }, true, 0.62);
    call = feed ? undefined : { x, y, until: time + 4.5 };
    if (call) investigate(call, false);
    if (feed) {
      for (let i = 0; i < 7; i++)
        food.push({
          x: Math.max(6, Math.min(w - 6, x + (rand() - 0.5) * 122 * scale)),
          y: Math.max(6, Math.min(h - 6, y + (rand() - 0.5) * 105 * scale)),
          age: 0,
        });
      food.splice(0, Math.max(0, food.length - 56));
    }
    changed = true;
  }
  const gestures: Omit<TouchHandlers, "active"> = {
    press: (p) => touchWater(p, true),
    tap: (p, feed) => {
      if (!feed) {
        const hit = fish.find((koi) =>
          koi.spine.some(
            (joint, i) =>
              Math.hypot(p.x - joint.x, p.y - joint.y) <
              Math.max(13, koi.length * (i < 9 ? 0.135 : 0.07)),
          ),
        );
        if (hit) {
          call = lead = undefined;
          send({ type: "pick", name: hit.name });
          selected = { name: hit.name, until: time + 3 };
          hit.startle = 0;

          changed = true;
          return;
        }
      }
      interact(p.x, p.y, feed);
    },
    drag: (p, quick) => {
      call = undefined;
      selected = undefined;
      disturbance = { ...p, until: time + (quick ? 1.55 : 0.75) };
      if (!quick && (!lead || !interested.length)) investigate(p, true);
      lead = quick ? undefined : { ...p, until: time + 1.9 };
      touchWater(p, false, quick ? 1.18 : 0.78);
      if (quick) {
        for (const koi of fish) {
          const dx = koi.x - p.x,
            dy = koi.y - p.y;
          if (Math.hypot(dx, dy) > scale * 157 || koi.startle > 0.4) continue;
          koi.escape = Math.atan2(dy, dx);
          koi.startle = 0.89;
          ripple(koi.x, koi.y, 33);
        }
      }
      changed = true;
    },
  };
  const scatter = () =>
    interact(w * (0.32 + rand() * 0.36), h * (0.34 + rand() * 0.3), true);

  // One curious fish investigates a drifting leaf. Food and gestures take priority.
  let leaf: (Point & { guest: Koi; age: number; nibbled: boolean }) | undefined;
  let forage = 6;
  function move(dt: number) {
    const activeForage = !view.reduced && !view.rain;
    if (!activeForage) leaf = undefined;
    else if (leaf) {
      leaf.age += dt;
      leaf.x += dt * scale * (4 + Math.sin(time) * 3);
      leaf.y += dt * scale * 3 * Math.cos(time * 0.77);
      if (leaf.age > 14 || !fish.includes(leaf.guest)) leaf = undefined;
    } else if ((forage -= dt) < 0) {
      forage = 19 + rand() * 22;
      const guest = fish[Math.floor(rand() * fish.length)];
      const x = guest.x + Math.cos(guest.angle) * guest.length * 0.95;
      const y = guest.y + Math.sin(guest.angle) * guest.length * 0.95;
      leaf = {
        guest,
        age: 0,
        nibbled: false,
        x: Math.min(w * 0.84, Math.max(w * 0.12, x)),
        y: Math.min(h * 0.86, Math.max(h * 0.14, y)),
      };
    }
    shoals.move(view.schools, time, dt, fish, disturbance);
    if (call && call.until < time) call = undefined;
    if (lead && lead.until < time) lead = undefined;
    if (disturbance && disturbance.until < time) disturbance = undefined;
    if (selected && selected.until < time) selected = undefined;
    for (const koi of fish) {
      if (
        !view.reduced &&
        koi.startle <= 0 &&
        koi.depth < 0.085 &&
        koi.eaten === 0 &&
        rand() < dt * 0.23
      )
        ripple(koi.x, koi.y, 21);
    }
    const reserved = new Set<Food>();
    const diners = food.length
      ? [...fish].sort((a, b) => {
          const crumb = food[0];
          return (
            Math.hypot(a.x - crumb.x, a.y - crumb.y) -
            Math.hypot(b.x - crumb.x, b.y - crumb.y)
          );
        })
      : fish;
    for (const koi of diners) {
      let nearest: Food | undefined;
      let best = Infinity;
      for (const crumb of food) {
        if (reserved.size >= 2 || koi.eaten > 0 || koi.startle > 0) break;
        if (reserved.has(crumb)) continue;
        const distance = Math.hypot(crumb.x - koi.x, crumb.y - koi.y);
        if (
          crumb.age <
          0.06 + (1 - koi.curiosity) * 0.65 + distance / (scale * 740)
        )
          continue;
        if (distance < best) {
          nearest = crumb;
          best = distance;
        }
      }
      if (nearest && best < koi.length * 0.105 && koi.depth < 0.23) {
        food.splice(food.indexOf(nearest), 1);
        ripple(nearest.x, nearest.y, 24);
        pondSplash(nearest.x / w, 0.41);
        koi.eaten = 0.85 + rand() * 0.8;
        ripple(nearest.x, nearest.y, 11);
        nearest = undefined;
      }
      if (nearest) reserved.add(nearest);
      // Investigate a disturbance from the approach side, without orbiting it.
      const cue = lead ?? call;
      let trail: Point | undefined;
      if (cue && !koi.eaten && interested.includes(koi)) {
        const dx = koi.x - cue.x,
          dy = koi.y - cue.y;
        const d = Math.hypot(dx, dy) || 1;
        const reach = scale * (145 + 345 * koi.curiosity);
        const age = call ? 4.5 - (call.until - time) : Infinity;
        const standOff = koi.length * (0.21 + 0.39 * (1 - koi.curiosity));
        if (
          d < reach &&
          d > standOff &&
          age > d / (scale * 620) + 0.5 * (1 - koi.curiosity)
        ) {
          trail = {
            x: cue.x + (dx / d) * standOff,
            y: cue.y + (dy / d) * standOff,
          };
        }
      }
      if (
        !nearest &&
        !trail &&
        leaf?.guest === koi &&
        !leaf.nibbled &&
        koi.startle <= 0 &&
        leaf.age > 1.1 &&
        leaf.age < 10
      ) {
        if (
          Math.hypot(leaf.x - koi.x, leaf.y - koi.y) < koi.length * 0.12 &&
          koi.depth < 0.1
        ) {
          leaf.nibbled = true;
          leaf.x += scale * 7;
          ripple(koi.x, koi.y, 36);
          ripple(koi.x, koi.y, 19);
          pondSplash(koi.x / w, 0.18);
        } else trail = leaf;
      }
      swim(koi, fish, w, h, nearest ?? trail, dt, time);
    }
    for (let i = food.length - 1; i >= 0; i--) {
      food[i].age += dt;
      if (food[i].age > 18) food.splice(i, 1);
    }
    if (!view.reduced && wetness > 0 && rand() < dt * wetness * 24) {
      const x = rand() * w,
        y = rand() * h,
        size = 12 + rand() ** 2 * 43;
      ripple(x, y, size);
      if (size > 48) pondSplash(x / w, 0.12);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      ring.age += dt * (ring.size > 47 ? 0.58 : 1.02);
      if (ring.age >= 1) rings.splice(i, 1);
    }
  }
  // The dragonfly alternates between hovering and darting across the surface.
  function dragonfly() {
    const cycle = Math.floor((time + 6) / 39);
    const visit = (time + 6) % 39;
    if (visit > 17) return;
    const phase = visit * 0.36;
    const travel = phase + 0.78 * Math.sin(phase * 1.12) + cycle * 2.14;
    const x = w * (0.53 + 0.287 * Math.cos(travel)),
      y = h * (0.48 + 0.265 * Math.sin(travel * 2));
    const direction = Math.atan2(
      0.53 * h * Math.cos(travel * 2),
      -0.287 * w * Math.sin(travel),
    );
    c.save();
    c.globalAlpha = Math.min(1, visit, 17 - visit) * (1 - wetness);
    c.translate(x, y);
    c.scale(scale, scale);
    oval(c, 9, 16, 19, 5, "#06263262", direction);
    c.rotate(direction);
    for (const sign of [-1, 1]) {
      const beat = 0.7 + 0.3 * Math.sin(time * 31);
      for (const offset of [-1, 1]) {
        const angle = sign * offset * (0.27 + 0.15 * Math.cos(time * 29));
        oval(
          c,
          offset * 5,
          sign * 13 * beat,
          3.8,
          14 * beat,
          "#163e5999",
          angle,
        );
        oval(
          c,
          offset * 5,
          sign * 13 * beat,
          3.1,
          13.2 * beat,
          "#baeff3d9",
          angle,
        );
        oval(c, offset * 5, sign * 14 * beat, 0.6, 10 * beat, "#ecffff", angle);
      }
    }
    oval(c, -6, 0, 20, 2.45, "#123945");
    oval(c, -9, -0.37, 16, 1.3, "#57c6e1");
    oval(c, 6, 0, 7, 3.8, "#295b79");
    oval(c, 6, -1, 5, 2, "#8ae8fb");
    oval(c, 13, 0, 3.3, 4, "#142d3a");
    c.restore();
  }
  function draw() {
    const { period } = view;
    const night = period === "Cozy night";
    if (sky) sky.drawBed(c, time, wetness);
    else c.drawImage(bed, 0, 0);
    c.save();
    c.globalCompositeOperation = "screen";
    c.fillStyle = pattern;
    for (let i = 0; i < 2; i++) {
      c.save();
      c.globalAlpha = sky
        ? (i === 0 ? 0.85 : 0.21) * (night ? 0.35 : 1 - wetness * 0.65)
        : (i === 0 ? 0.17 : 0.12) *
          (banks === 0 ? 1.8 : banks === 2 ? 0.65 : 1);
      c.translate(
        w / 2 + ((time * (i ? 4 : -6)) % 512),
        h / 2 + 19 * Math.sin(time * 0.18 + i),
      );
      c.rotate(i * 0.74 + 0.045 * Math.sin(time * 0.11));
      c.scale(
        (1.5 + i * 0.51) * scale,
        scale * (1.04 + 0.086 * Math.sin(time * 0.5 + i)),
      );
      c.fillRect(
        -2 * w - 2 * h - 1024,
        -2 * h - 2 * w,
        4 * w + 4 * h + 2048,
        4 * h + 4 * w,
      );
      c.restore();
    }
    c.restore();
    const { clarity, season } = view.climate;
    c.fillStyle = ["#3f918b", "#17526c", "#695b33", "#829bae"][season];
    c.globalAlpha = (1 - clarity) * 0.79;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    const byDepth = [...fish].sort((a, b) => b.depth - a.depth);
    for (const koi of byDepth) paintKoi(c, koi, true, !!sky);
    shoals.paint(c, view.schools);
    for (const koi of byDepth) paintKoi(c, koi);
    if (clarity < 0.85) {
      c.fillStyle = "#144d58";
      c.globalAlpha = (0.85 - clarity) * 0.38;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }
    if (leaf) {
      c.save();
      c.translate(leaf.x, leaf.y);
      c.scale(scale, scale);
      c.rotate(Math.sin(time * 0.73) * 0.45 + leaf.age * 0.27);
      c.globalAlpha = Math.min(1, leaf.age, 14 - leaf.age);
      oval(c, 3, 5, 15, 6, "#07273477");
      c.beginPath();
      c.moveTo(-14, 0);
      c.quadraticCurveTo(0, -13, 16, 0);
      c.quadraticCurveTo(-1, 13, -14, 0);
      c.fillStyle =
        season === 2 ? "#ea8837" : season === 3 ? "#a8774f" : "#a5c059";
      c.fill();
      c.beginPath();
      c.moveTo(-18, 1);
      c.lineTo(13, 0);
      c.strokeStyle = "#67491690";
      c.lineWidth = 1;
      c.stroke();
      c.restore();
    }
    if (banks === 0) {
      // Fine bubbles rising from two fissures in the spring bed.
      c.save();
      for (let i = 0; i < 24; i++) {
        const age = (time * (0.2 + 0.015 * (i % 6)) + i * 0.618) % 1;
        const x =
          w * (i % 2 ? 0.86 : 0.14) +
          scale * (Math.sin(i * 73) * 17 + age * 12 * Math.cos(time * 2 + i));
        const y =
          h * (i % 2 ? 0.63 : 0.29) +
          scale * (Math.cos(i * 13) * 16 - age * 42);
        const r = scale * (1.2 + (i % 4) * 0.7) * (0.42 + age);
        c.globalAlpha = Math.sin(age * Math.PI) * 0.7;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.strokeStyle = "#bbfaff";
        c.lineWidth = 0.8 * scale;
        c.stroke();
        oval(c, x - r * 0.4, y - r * 0.46, r * 0.34, r * 0.22, "white", -0.6);
      }
      c.restore();
    }
    for (let i = 0; i < 4; i++) {
      const x = w * (0.47 + 0.58 * Math.cos(i * 4.8 + time * 0.045)),
        y = h * (0.5 + 0.58 * Math.sin(i * 3.72 + time * 0.057));
      drawGlow(c, x, y, scale * 350, sky ? "#5d9ccc17" : "#06335048");
    }
    for (let i = 0; i < 68; i++) {
      const x = w * ((i * 0.618 + time * 0.004) % 1),
        y = h * (0.5 + 0.51 * Math.sin(i * 6.73 + time * 0.023));
      oval(
        c,
        x,
        y,
        scale * (1 + 0.66 * Math.cos(i * 3)),
        scale * 0.87,
        "#f3ffe591",
      );
    }
    // Loose petals drift in small eddies just off the banks.
    for (let i = 0; i < (banks === 0 || sky ? 0 : 10); i++) {
      const phase = time * (0.072 + i * 0.004) + i * 4.17;
      const x = w * (i % 2 ? 0.81 : 0.19) + Math.cos(phase) * scale * 54;
      const y =
        h * (0.18 + ((i * 0.381) % 1) * 0.68) +
        Math.sin(phase * 1.3) * scale * 39;
      const r = scale * (4.2 + (i % 3) * 1.2) * (banks === 2 ? 1.95 : 1);
      c.save();
      c.translate(x, y);
      c.rotate(phase + 0.42 * Math.sin(phase * 3));
      c.beginPath();
      c.moveTo(-r, 0);
      c.bezierCurveTo(r * 0.4, -r, r * 1.3, -r * 0.45, r, 0);
      c.bezierCurveTo(r * 0.5, r * 0.6, 0, r * 0.4, -r, 0);
      c.shadowColor = "#063938aa";
      c.shadowBlur = 3 * scale;
      c.shadowOffsetY = 2 * scale;
      const petal = c.createLinearGradient(-r, 0, r, 0);
      petal.addColorStop(0, banks === 2 ? "#b86727" : "#fa7498");
      petal.addColorStop(1, banks === 2 ? "#ffdb78" : "#fff7e7");
      c.fillStyle = petal;
      c.fill();
      c.restore();
    }
    // Soft glints on open water, behind the lily pads.
    if (banks === 1 && !night && wetness < 1) {
      c.save();
      c.fillStyle = "#fffbd6";
      const phase = view.reduced ? 0 : time;
      for (let i = 0; i < 32; i++) {
        const glint = Math.cos(phase * 1.4 + i * 2.4);
        if (glint < 0.55) continue;
        const x = w * ((i * 0.618 + 0.12) % 1);
        const y = h * ((i * 0.357 + 0.41) % 1) + 5 * Math.sin(phase + i);
        const r = scale * (4 + (i % 4)) * glint;
        c.globalAlpha = (glint - 0.55) * 2 * (1 - wetness);
        c.beginPath();
        c.moveTo(x, y - r);
        c.quadraticCurveTo(x, y, x + r, y);
        c.quadraticCurveTo(x, y, x, y + r);
        c.quadraticCurveTo(x, y, x - r, y);
        c.quadraticCurveTo(x, y, x, y - r);
        c.fill();
      }
      c.restore();
    }
    if (sky) sky.surface(c, time, night, wetness);
    refract(c, wake, w, h, waterScale());
    if (!sky) c.drawImage(garden, 0, 0);
    if (willow) {
      for (const side of [0, 1]) {
        c.save();
        c.translate(side * w, side ? h : 0);
        c.rotate(side * Math.PI + 0.028 * Math.sin(time * 0.62 + side * 3));
        const size = Math.min(w * 0.43, willow.width);
        c.drawImage(willow, 0, 0, size, size);
        c.restore();
      }
    }
    if (night) {
      c.fillStyle = "#14255c35";
      c.fillRect(0, 0, w, h);
    }
    if (period === "Golden hour") {
      c.fillStyle = "#e9772726";
      c.fillRect(0, 0, w, h);
    }
    if (period === "Morning light")
      drawGlow(c, w * 0.74, 0, w * 0.72, "#fffab345");
    if (!night && !view.reduced) {
      // Several soft lobes pass together, briefly dimming fish and banks.
      const pass = (time + 12) % 68;
      if (pass < 42) {
        const x = w * ((pass / 42) * 2.6 - 0.8);
        const y = h * (0.31 + 0.33 * Math.sin(time * 0.058));
        c.save();
        c.globalAlpha = (1 - wetness) * Math.min(1, pass / 5, (42 - pass) / 5);
        for (let i = 0; i < 4; i++) {
          drawGlow(
            c,
            x + w * 0.13 * Math.cos(i * 2.1),
            y + h * 0.18 * Math.sin(i * 2.3),
            Math.min(w, h) * (0.4 + 0.065 * i),
            "#14345a18",
          );
        }
        c.restore();
      }
    }
    if (wetness > 0) {
      c.fillStyle = "rgba(23,37,68," + wetness * 0.23 + ")";
      c.fillRect(0, 0, w, h);
    }
    if (night && wetness < 1) {
      for (let i = 0; i < 24; i++) {
        const x = w * (0.5 + 0.437 * Math.sin(i * 27.6 + time * 0.038)),
          y = h * (0.5 + 0.471 * Math.cos(i * 55 + time * 0.053));
        c.globalAlpha =
          (1 - wetness) * (0.51 + 0.48 * Math.cos(time * 1.5 + i));
        haze(c, x, y, 15 * scale, "#e0fc7480");
        oval(c, x, y, 2 * scale, 2 * scale, "#ffffad");
      }
      c.globalAlpha = 1;
    }
    if (!night && !sky && !view.reduced && wetness < 1) dragonfly();
    for (const ring of rings) {
      const radius = ring.size * (0.09 + ring.age) * scale;
      c.lineWidth = 1.45;
      c.strokeStyle = "rgba(219,255,251," + 0.67 * (1 - ring.age) + ")";
      c.beginPath();
      c.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "rgba(0,53,67," + 0.32 * (1 - ring.age) + ")";
      c.beginPath();
      c.arc(ring.x, ring.y, radius + 2, 0, Math.PI * 2);
      c.stroke();
    }
    for (const crumb of food) {
      oval(c, crumb.x, crumb.y + 1, 4, 4, "#774325");
      oval(c, crumb.x, crumb.y - 1, 3.6, 3.5, "#ffcb75");
    }
  }
  function showName() {
    if (!selected) return;
    const koi = fish.find((k) => k.name === selected?.name);
    if (!koi) return;
    const mid = koi.spine[5];

    const y = mid.y < 130 ? mid.y + scale * 50 : mid.y - scale * 50;
    c.save();
    c.globalAlpha = Math.min(1, (selected.until - time) * 3);
    c.font = "bold 14px Segoe UI, sans-serif";
    const label = view.climate.aliases[koi.name] || koi.name;
    const width = Math.min(w - 8, c.measureText(label).width + 28);
    const x = Math.max(width / 2 + 3, Math.min(w - width / 2 - 3, mid.x));
    c.fillStyle = "#fffaf0";
    c.beginPath();
    c.roundRect(x - width / 2, y - 15, width, 30, 15);
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = "#dfd3b9";
    c.stroke();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#303e38";
    c.fillText(label, x, y, width - 18);
    c.restore();
  }
  let previous = "";
  const due = frameLimiter();
  function render(now: number) {
    if (!active) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(render);
    if (!w || !h || !due(now, view.climate.fps || 30)) return;
    const { rain, period, paused } = view;
    if (fish.length !== view.population) {
      const count = view.population;
      if (count < fish.length) fish.length = count;
      else fish.push(...spawnKoi(w, h, scale, count).slice(fish.length));
      changed = true;
    }
    if (banks !== view.banks) {
      banks = view.banks;
      paintScene();
      changed = true;
    }
    const key =
      period +
      rain +
      paused +
      view.schools +
      ":" +
      view.climate.clarity +
      ":" +
      view.climate.season +
      ":" +
      view.climate.live +
      ":" +
      view.climate.snow;
    const still =
      paused ||
      (view.reduced &&
        !food.length &&
        !call &&
        !lead &&
        !selected &&
        !disturbance &&
        !rings.length);
    if (still && !changed && previous === key) {
      last = now;
      return;
    }
    const dt = Math.min(0.08, (now - last) / 1000) * view.climate.speed;
    last = now;
    previous = key;
    changed = false;
    wetness =
      paused || view.reduced
        ? Number(rain)
        : Math.max(0, Math.min(1, wetness + dt * (rain ? 0.51 : -0.32)));
    if (!still) {
      time += dt;
      move(dt);
      wake.advance(dt);
    }
    if (view.reduced) wake.clear();
    draw();
    particles(c, w, h, time, { ...view.climate, rain }, "pond");
    showName();
  }
  render(performance.now());
  send({ type: "ready" });
  return {
    input(event: PondInput) {
      switch (event.type) {
        case "feed":
          return scatter();
        case "press":
          return gestures.press(event.point);
        case "tap":
        case "drag":
          return gestures[event.type](event.point, event.flag);
        case "state":
          view = event.view;
      }
      if (active !== view.active) {
        active = view.active;
        if (!active) {
          wake.clear();
          cancelAnimationFrame(frame);
          frame = 0;
          return;
        }
        last = performance.now() - 32;
        changed = true;
        frame = requestAnimationFrame(render);
      }
      resize();
    },
    dispose() {
      active = false;
      cancelAnimationFrame(frame);
      glows.clear();
      causticTile = undefined;
      canvas.width = canvas.height = 0;
    },
  };
}
