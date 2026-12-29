import { gardenEdges, stoneArt } from "./gardenArt";
import { frameLimiter } from "./frameRate";
import { seeded } from "./pondArt";
import { sandBed, type Point } from "./sand";
import { rakeMotion } from "./rakeMotion";
import {
  enableGardenAudio,
  prepareRakeSound,
  sandSound,
  stopSandSound,
  stoneSound,
} from "./audio";

type Stroke =
  | {
      tool: "rake" | "stylus" | "smooth";
      path: Point[];
      teeth?: number;
      angles?: number[];
    }
  | { tool: "rings"; center: Point; bloom: boolean }
  | { tool: "add" | "move"; index: number; center: Point; direction: Point }
  | { tool: "clear" };

function stepAngle(current: number, target: number, amount: number) {
  let diff = ((target - current + Math.PI) % (2 * Math.PI)) - Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  return current + diff * amount;
}

// Normalized coordinates keep the garden editable across resizes and scene changes.
export type GardenSession = { strokes: Stroke[] };

export function buildGarden(
  host: HTMLElement,
  { strokes }: GardenSession,
  onUndo: (value: boolean) => void,
  texture = 0,
) {
  prepareRakeSound();
  const surface = document.createElement("canvas");
  const foreground = document.createElement("canvas");
  const c = foreground.getContext("2d")!;
  host.append(surface, foreground);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let w = 0,
    h = 0,
    pitch = 0,
    bed: ReturnType<typeof sandBed>,
    edges: HTMLCanvasElement;
  type Stone = Point & { r: number } & ReturnType<typeof stoneArt>;
  let stones: Stone[] = [];
  let centers: Point[] = [];
  let top = 0,
    bottom = 0;
  let frame = 0,
    hold = 0;
  let pointer: number | undefined;
  let lastMove = 0;
  let trackRake: ReturnType<typeof rakeMotion> | undefined;
  let origin: Point, prev: Point, offset: Point;
  let moving = -1;
  const samples: (Point & { time: number })[] = [];
  let stroke: Stroke | undefined;
  let rakePoint: Point | undefined;
  let rakeAngle = 0;
  let rakeTrail: Point[] = [];
  let showRake = false;
  let isRaking = false;
  const relative = ({ x, y }: Point) => ({ x: x / w, y: y / h });
  const absolute = ({ x, y }: Point) => ({ x: x * w, y: y * h });
  // Stone indices are stable across undo, texture changes and resizing.
  const radiusFor = (index: number) =>
    pitch *
    ([4.77, 3.86, 2.4, 1.15, 1.94, 0.88][index] ??
      1.7 + ((index * 7) % 13) / 8);
  function makeStone(p: Point, index: number) {
    const r = radiusFor(index);
    return { ...p, r, ...stoneArt(r, index + 1, true) };
  }
  function openSpot(index: number, preferred: Point) {
    const r = radiusFor(index);
    const margin = r + pitch;
    // Search outward from the requested spot, leaving space to pick it up.
    const step = pitch * 1.5;
    const limit = Math.hypot(w, h);
    for (let i = 0; step * Math.sqrt(i) < limit; i++) {
      const d = step * Math.sqrt(i);
      const angle = i * 2.4;
      const x = preferred.x + d * Math.cos(angle);
      const y = preferred.y + d * Math.sin(angle);
      if (
        x < margin ||
        x > w - margin ||
        y < top + margin ||
        y > bottom - margin
      )
        continue;
      if (
        !stones.some(
          (other, j) =>
            j < index &&
            Math.hypot(x - other.x, y - other.y) < other.r + margin,
        )
      )
        return { x, y };
    }
  }
  const place = (i: number, p: Point) => {
    const stone = stones[i],
      margin = stone.r + pitch * 0.3;
    stone.x = Math.max(margin, Math.min(w - margin, p.x));
    stone.y = Math.max(top + margin, Math.min(bottom - margin, p.y));
  };
  function dragStone(p: Point) {
    const stone = stones[moving];
    const last = { x: stone.x, y: stone.y };
    place(moving, p);
    // Slide past neighbouring pebbles instead of burying one under another.
    for (const other of stones) {
      if (other === stone) continue;
      const dx = stone.x - other.x,
        dy = stone.y - other.y;
      const d = Math.hypot(dx, dy);
      const gap = 0.84 * (stone.r + other.r);
      if (d < gap)
        place(moving, {
          x: other.x + (d ? dx / d : 1) * gap,
          y: other.y + (d ? dy / d : 0) * gap,
        });
    }
    if (
      stones.some(
        (s) =>
          s !== stone &&
          Math.hypot(stone.x - s.x, stone.y - s.y) < (s.r + stone.r) * 0.75,
      )
    ) {
      place(moving, last);
    }
  }
  function drawRake() {
    if (!showRake || !rakePoint || moving >= 0) return;
    if (host.dataset.tool !== "rake") return;
    const teeth = Number(host.dataset.teeth) || 5;
    const barHalf = ((teeth - 1) / 2 + 0.52) * pitch;
    const barThick = pitch * 0.62;
    const lift = isRaking ? 0.16 : 0.65;
    const shadowOff = pitch * lift;
    c.save();
    c.translate(rakePoint.x, rakePoint.y);
    c.rotate(rakeAngle);
    c.translate(pitch * 0.42, 0);
    c.globalAlpha = isRaking ? 1 : 0.88;

    // Soft cast shadow on the sand (deeper when lifted while hovering)
    c.fillStyle = isRaking ? "#472a1242" : "#472a122e";
    c.beginPath();
    c.roundRect(
      -barThick * 0.55 + shadowOff * 0.55,
      -barHalf + shadowOff * 0.85,
      barThick * 1.1,
      barHalf * 2,
      barThick * 0.4,
    );
    c.fill();
    // Subtle handle stub shadow (points ahead in the direction you pull)
    c.beginPath();
    c.roundRect(
      pitch * 0.35 + shadowOff * 0.55,
      -pitch * 0.24 + shadowOff * 0.85,
      pitch * 1.35,
      pitch * 0.48,
      pitch * 0.22,
    );
    c.fill();

    // Wooden teeth tips peeking behind the crossbar, aligned with the furrows
    for (let i = 0; i < teeth; i++) {
      const y = (i - (teeth - 1) / 2) * pitch;
      c.fillStyle = "#5d3b20";
      c.beginPath();
      c.roundRect(
        -barThick * 0.18 - pitch * 0.44,
        y - pitch * 0.16,
        pitch * 0.44,
        pitch * 0.32,
        pitch * 0.12,
      );
      c.fill();
      c.fillStyle = "#b08456";
      c.beginPath();
      c.roundRect(
        -barThick * 0.18 - pitch * 0.36,
        y - pitch * 0.12,
        pitch * 0.36,
        pitch * 0.22,
        pitch * 0.1,
      );
      c.fill();
    }

    // Short handle stub (just the top part of the rake, leading forward)
    const stubGrad = c.createLinearGradient(0, -pitch * 0.25, 0, pitch * 0.25);
    stubGrad.addColorStop(0, "#d7b384");
    stubGrad.addColorStop(0.55, "#b38454");
    stubGrad.addColorStop(1, "#7c5330");
    c.fillStyle = stubGrad;
    c.beginPath();
    c.roundRect(
      pitch * 0.25,
      -pitch * 0.22,
      pitch * 1.4,
      pitch * 0.44,
      pitch * 0.22,
    );
    c.fill();
    c.strokeStyle = "#69442577";
    c.lineWidth = Math.max(1, pitch * 0.06);
    c.stroke();

    // Main wooden crossbar (top view)
    const barGrad = c.createLinearGradient(
      -barThick * 0.5,
      0,
      barThick * 0.5,
      0,
    );
    barGrad.addColorStop(0, "#7f5430");
    barGrad.addColorStop(0.32, "#c29461");
    barGrad.addColorStop(0.72, "#d4ae7d");
    barGrad.addColorStop(1, "#96683f");
    c.fillStyle = barGrad;
    c.beginPath();
    c.roundRect(
      -barThick * 0.5,
      -barHalf,
      barThick,
      barHalf * 2,
      barThick * 0.38,
    );
    c.fill();
    c.strokeStyle = "#5c3b2088";
    c.lineWidth = Math.max(1, pitch * 0.06);
    c.stroke();

    // Small wooden join pegs on top of the bar aligned with each tine
    for (let i = 0; i < teeth; i++) {
      const y = (i - (teeth - 1) / 2) * pitch;
      c.fillStyle = "#7a512e";
      c.beginPath();
      c.arc(0, y, pitch * 0.11, 0, Math.PI * 2);
      c.fill();
    }

    // Center collar binding where the handle meets the bar
    c.fillStyle = "#5a3d24";
    c.beginPath();
    c.roundRect(
      -barThick * 0.24,
      -pitch * 0.28,
      barThick * 0.86,
      pitch * 0.56,
      pitch * 0.14,
    );
    c.fill();

    c.restore();
  }
  function draw(
    flying = moving,
    lift = pitch * 0.54,
    position: Point = stones[flying],
    tilt = 0,
  ) {
    c.clearRect(0, 0, w, h);
    stones.forEach(({ image, x, y }, i) => {
      if (i !== flying)
        c.drawImage(image, x - image.width / 2, y - image.height / 2);
    });
    if (flying >= 0) {
      const { body, shadow, r } = stones[flying];
      const { x, y } = position;
      const z = reduce.matches ? 0 : lift;
      const size = body.width * (1 + (0.025 * z) / pitch);
      // Light comes from the upper left. Keep the shadow on the sand.
      c.save();
      c.translate(x + r * 0.12 + z * 0.51, y + r * 0.16 + z * 0.66);
      c.rotate(tilt);
      c.globalAlpha = 0.48 / (1 + z / (r + pitch));
      const spread = body.width + z * 0.42;
      c.drawImage(shadow, -spread / 2, -spread / 2, spread, spread);
      c.restore();
      c.save();
      c.translate(x, y - z * 0.53);
      c.rotate(tilt);
      c.drawImage(body, -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.drawImage(edges, 0, 0);
    drawRake();
  }
  function restore() {
    centers.forEach((p, i) => place(i, p));
    let count = centers.length;
    let lastClear = strokes.length - 1;
    while (lastClear >= 0 && strokes[lastClear].tool !== "clear") lastClear--;
    if (lastClear < 0) bed.reset(centers);
    else bed.clear();
    strokes.forEach((s, i) => {
      if (s.tool === "add" || s.tool === "move") {
        let center = absolute(s.center);
        if (s.tool === "add") {
          count++;
          center = openSpot(s.index, center) ?? center;
          stones[s.index] ??= makeStone(center, s.index);
        }
        place(s.index, center);
        if (i > lastClear) {
          bed.start();
          bed.impact(stones[s.index], s.direction, false);
        }
      } else if (i > lastClear) {
        if (s.tool === "rings") {
          bed.start();
          bed.rings(absolute(s.center), s.bloom, 1, false);
        }
        if (s.tool === "rake" || s.tool === "stylus" || s.tool === "smooth") {
          bed.start();
          let prev = absolute(s.path[0]);
          const press = s.tool === "rake" && s.path.length === 1;
          for (
            let j = s.tool === "smooth" || press ? 0 : 1;
            j < s.path.length;
            j++
          ) {
            const p = absolute(s.path[j]);
            bed.sweep(prev, p, {
              tool: s.tool,
              teeth: s.teeth,
              angleA: s.angles?.[Math.max(0, j - 1)],
              angleB: s.angles?.[j],
              render: false,
            });
            prev = p;
          }
        }
      }
    });
    stones.length = count;
    bed.refresh();
    draw();
    onUndo(strokes.length > 0);
  }
  function resize() {
    if (host.dataset.active !== "true") return;
    const ratio = Math.min(
      devicePixelRatio,
      2,
      Math.sqrt(2400000 / (host.clientWidth * host.clientHeight)),
    );
    const width = Math.round(host.clientWidth * ratio),
      height = Math.round(host.clientHeight * ratio);
    if (!width || !height || (w === width && h === height)) return;
    finish();
    stopAnimation();
    w = surface.width = foreground.width = width;
    h = surface.height = foreground.height = height;
    pitch = Math.max(10 * ratio, Math.min(w, h) / 50);
    const main = host.closest("main")!;
    top = Math.min(
      h * 0.27,
      main.querySelector(".scenes")!.getBoundingClientRect().bottom * ratio,
    );
    bottom = Math.max(
      h * 0.76,
      main.querySelector(".controls")!.getBoundingClientRect().top * ratio,
    );
    bed = sandBed(surface, pitch, texture);
    const a = absolute(w < h ? { x: 0.31, y: 0.335 } : { x: 0.239, y: 0.415 });
    const b = absolute(w < h ? { x: 0.697, y: 0.656 } : { x: 0.762, y: 0.57 });
    const at = (p: Point, x: number, y: number) => ({
      x: p.x + x * pitch,
      y: p.y + y * pitch,
    });
    centers = [
      a,
      b,
      at(a, 4.45, 3.32),
      at(a, 1.22, 5.07),
      at(b, -3.67, -2.38),
      at(b, -4.21, 0.59),
    ];
    stones = centers.map(makeStone);
    edges = gardenEdges(w, h, pitch);
    restore();
  }
  function stopAnimation() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    const s = strokes[strokes.length - 1];
    if (s?.tool === "rings") bed.rings(absolute(s.center), s.bloom);
    if (s?.tool === "add" || s?.tool === "move") {
      bed.impact(stones[s.index], s.direction);
      draw();
    }
  }
  function addStone() {
    finish();
    stopAnimation();
    const index = stones.length;
    const center = openSpot(index, { x: w / 2, y: h / 2 });
    if (!center) return false;
    enableGardenAudio();
    stones.push(makeStone(center, index));
    dropStone("add", index);
    return true;
  }
  function releaseStone(time: number) {
    const index = moving,
      stone = stones[index];
    // Estimate velocity at the last movement. Let it decay separately while
    // held so sparse pointer events don't turn a quick flick into a drop.
    const last = samples[samples.length - 1];
    const first =
      samples.find((s) => s !== last && last.time - s.time <= 90) ??
      samples[samples.length - 2];
    const dx = stone.x - first.x,
      dy = stone.y - first.y;
    const length = Math.hypot(dx, dy);
    const speed =
      (length * 1000) / (pitch * Math.max(24, last.time - first.time));
    const carry = Math.max(0, 1 - Math.max(0, time - last.time - 52) / 85);
    const flick = carry * Math.min(1, Math.max(0, (speed - 17) / 85));
    const ux = dx / (length || 1),
      uy = dy / (length || 1);
    dropStone("move", index, ux, uy, flick);
  }
  function dropStone(
    tool: "move" | "add",
    index: number,
    ux = 0,
    uy = 0,
    flick = 0,
  ) {
    const stone = stones[index];
    const from = { x: stone.x, y: stone.y };
    const radius = stone.r / pitch;
    const weight = 1 / (0.86 + radius * 0.12);
    const range = Math.min(
      pitch * weight * flick * (4 + 10 * flick),
      Math.min(w, h) * 0.28,
    );
    // Resolve the first obstruction before the flight so undo and resize can
    // restore the same resting position even halfway through the throw.
    const steps = Math.ceil(range / (pitch * 0.25));
    for (let i = 1; i <= steps; i++) {
      const distance = (range * i) / steps;
      const x = from.x + ux * distance,
        y = from.y + uy * distance;
      const margin = stone.r + 0.3 * pitch;
      if (
        x < margin ||
        x > w - margin ||
        y < top + margin ||
        y > bottom - margin
      )
        break;
      if (
        stones.some(
          (other) =>
            other !== stone &&
            Math.hypot(x - other.x, y - other.y) < 0.84 * (stone.r + other.r),
        )
      )
        break;
      stone.x = x;
      stone.y = y;
    }
    const distance = Math.hypot(stone.x - from.x, stone.y - from.y);
    const force = flick * Math.sqrt(distance / (range || 1));
    const direction = { x: ux * force, y: uy * force };
    strokes.push({ tool, index, center: relative(stone), direction });
    onUndo(true);
    moving = -1;
    bed.start();

    // Integrate height under constant gravity, then dissipate the remaining
    // horizontal speed in a short skid through the loose sand.
    const gravity = 205 * pitch,
      height = (tool === "add" ? 2.4 : 0.54) * pitch;
    const rise = 19 * force * weight * pitch;
    const flight =
      (rise + Math.sqrt(rise * rise + 2 * gravity * height)) / gravity;
    const skid = Math.min(distance * 0.22, pitch * 1.35 * force * weight);
    const slide = 0.055 + force * 0.085;
    const turn = (ux - uy * 0.35) * force * weight * 0.24;
    const random = seeded(511 + index * 17 + strokes.length);
    const grains = Array.from(
      { length: Math.round(5 + radius * 2 + force * 54) },
      () => {
        const angle = random() * Math.PI * 2;
        const edge =
          stone.profile[
            Math.floor((angle * stone.profile.length) / (2 * Math.PI))
          ];
        const x = Math.cos(angle),
          y = Math.sin(angle);
        const speed = pitch * (1.6 + force * 8) * (0.35 + random());
        return {
          x: stone.x + x * edge,
          y: stone.y + y * edge,
          vx: speed * (x + 0.82 * direction.x),
          vy: speed * (y + 0.82 * direction.y),
          duration: 0.07 + random() * (0.06 + force * 0.19),
          size: pitch * (0.043 + random() * 0.083),
          color:
            random() > 0.45
              ? ["#fff0c9", "#fff8ee", "#b6b2a8"][texture]
              : "#583f2d",
        };
      },
    );
    const start = performance.now();
    let landed = false;
    const due = frameLimiter();
    function tick(now: number) {
      if (!due(now, Number(host.dataset.fps) || 60)) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const t = reduce.matches ? Infinity : Math.max(0, (now - start) / 1000);
      if (t < flight) {
        const u = t / flight;
        const travel = (distance - skid) * u;
        draw(
          index,
          height + rise * t - (gravity * t * t) / 2,
          { x: from.x + ux * travel, y: from.y + uy * travel },
          turn * u,
        );
      } else {
        if (!landed) {
          landed = true;
          stoneSound(force, radius, stone.x / w);
          bed.impact(stone, direction);
        }
        const elapsed = t - flight;
        const rest = Math.max(0, 1 - elapsed / slide);
        if (rest > 0 && skid > 0) {
          draw(
            index,
            0,
            {
              x: stone.x - ux * skid * rest * rest,
              y: stone.y - uy * skid * rest * rest,
            },
            turn * rest * rest,
          );
        } else draw();
        let settling = rest > 0;
        for (const g of grains) {
          const u = elapsed / g.duration;
          if (u >= 1) continue;
          settling = true;
          const x = g.x + g.vx * elapsed,
            y = g.y + g.vy * elapsed;
          const z = gravity * elapsed * (g.duration - elapsed) * 0.5;
          c.globalAlpha = (1 - u * u) * 0.25;
          c.fillStyle = "#392312";
          c.fillRect(x + z * 0.45, y + z * 0.5, g.size, g.size);
          c.globalAlpha = (1 - u * u) * 0.88;
          c.fillStyle = g.color;
          c.fillRect(x, y - z * 0.55, g.size, g.size);
        }
        c.globalAlpha = 1;
        if (!settling) {
          frame = 0;
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }
    tick(start);
  }
  function ripple(center: Point, bloom: boolean) {
    strokes.push({ tool: "rings", center: relative(center), bloom });
    onUndo(true);
    sandSound(12, center.x / w);
    bed.start();
    const start = performance.now();
    const due = frameLimiter();
    const tick = (now: number) => {
      if (!due(now, Number(host.dataset.fps) || 60)) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const t = reduce.matches
        ? 1
        : Math.min(1, Math.max(0, now - start) / (bloom ? 920 : 495));
      bed.rings(center, bloom, 1 - (1 - t) ** 2);
      frame = t < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
  }
  function hit(p: Point) {
    for (let i = stones.length - 1; i >= 0; i--) {
      const s = stones[i];
      const dx = p.x - s.x,
        dy = p.y - s.y;
      if (Math.abs(dx) > s.r * 1.1 || Math.abs(dy) > s.r * 1.1) continue;
      const angle = Math.atan2(dy, dx) / (2 * Math.PI);
      const edge = s.profile[Math.floor(((angle + 1) % 1) * s.profile.length)];
      if (Math.hypot(dx, dy) <= edge) return i;
    }
    return -1;
  }
  const locate = (e: PointerEvent) => ({
    x: (e.clientX * w) / host.clientWidth,
    y: (e.clientY * h) / host.clientHeight,
  });
  function down(e: PointerEvent) {
    if (e.button !== 0 || pointer !== undefined) return;
    enableGardenAudio();
    stopAnimation();
    pointer = e.pointerId;
    lastMove = e.timeStamp;
    foreground.setPointerCapture(pointer);
    origin = prev = locate(e);
    moving = hit(origin);
    if (moving >= 0) {
      const s = stones[moving];
      samples.length = 0;
      samples.push({ x: s.x, y: s.y, time: e.timeStamp });
      offset = { x: origin.x - s.x, y: origin.y - s.y };
      showRake = false;
      foreground.style.cursor = "grabbing";
      draw();
    } else if (host.dataset.tool === "smooth") {
      showRake = false;
      bed.start();
      stroke = { tool: "smooth", path: [relative(origin)] };
      bed.sweep(origin, origin, { tool: "smooth" });
    } else if (host.dataset.tool === "stylus") {
      showRake = false;
      hold = window.setTimeout(() => {
        finish();
        ripple(origin, true);
      }, 475);
    } else {
      rakePoint = origin;
      rakeTrail = [];
      showRake = true;
      isRaking = true;
      foreground.style.cursor = "none";
      trackRake = rakeMotion(origin.x, origin.y, e.timeStamp);
      draw();
    }
  }
  function move(e: PointerEvent) {
    const p = locate(e);
    if (pointer === undefined) {
      const lastTool = strokes[strokes.length - 1]?.tool;
      if (frame && (lastTool === "move" || lastTool === "add")) return;
      const overStone = hit(p) >= 0;
      const inRakeMode = host.dataset.tool === "rake";
      if (!overStone && inRakeMode && e.pointerType !== "touch") {
        rakePoint = p;
        showRake = true;
        isRaking = false;
        foreground.style.cursor = "none";
      } else {
        showRake = false;
        foreground.style.cursor = overStone ? "grab" : "crosshair";
      }
      draw();
      return;
    }
    if (e.pointerId !== pointer) return;
    const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
    const isRakeGesture =
      moving < 0 &&
      (stroke?.tool === "rake" || (!stroke && host.dataset.tool === "rake"));
    if (isRakeGesture && trackRake) {
      const motion = trackRake(p.x, p.y, e.timeStamp, pitch);
      if (motion) {
        const teeth =
          stroke?.tool === "rake" ? stroke.teeth : Number(host.dataset.teeth) || 5;
        sandSound(motion.speed, p.x / w, teeth, motion.directionY);
      }
    }
    // Keep the usual spacing for quick sweeps, but let a slow hand
    // move the rake tip without waiting for a full segment.
    const minDist = isRakeGesture
      ? pitch * (e.timeStamp - lastMove > 45 ? 0.08 : 0.25)
      : stroke || (moving >= 0 && samples.length > 1)
        ? 0.5
        : pitch * 0.24;
    if (dist < minDist) return;
    const seconds = Math.max(0.008, (e.timeStamp - lastMove) / 1000);
    lastMove = e.timeStamp;
    clearTimeout(hold);
    if (moving >= 0) {
      dragStone({ x: p.x - offset.x, y: p.y - offset.y });
      const { x, y } = stones[moving];
      samples.push({ x, y, time: e.timeStamp });
      // Keep the pickup position as well, to restore a cancelled drag.
      if (samples.length > 12) samples.splice(1, 1);
      draw();
    } else {
      const dir = Math.atan2(p.y - prev.y, p.x - prev.x);
      if (!stroke) {
        rakeAngle = dir;
        rakePoint = prev;
        rakeTrail = [{ x: prev.x, y: prev.y }];
        bed.start();
        const teeth = Number(host.dataset.teeth) || 5;
        const tool = host.dataset.tool === "stylus" ? "stylus" : "rake";
        stroke = {
          tool,
          path: [relative(origin)],
          teeth: tool === "rake" ? teeth : undefined,
          angles: tool === "rake" ? [dir] : undefined,
        };
      }
      if (stroke.tool === "rake") {
        const prevAngle = rakeAngle;
        const prevPoint = rakePoint ?? prev;
        const smoothed = {
          x: prevPoint.x + (p.x - prevPoint.x) * 0.72,
          y: prevPoint.y + (p.y - prevPoint.y) * 0.72,
        };
        const sDist = Math.hypot(
          smoothed.x - prevPoint.x,
          smoothed.y - prevPoint.y,
        );
        rakeTrail.push(smoothed);
        if (rakeTrail.length > 24) rakeTrail.shift();
        // Measure tangent over a rolling ~0.85 * pitch chord along the real path:
        // immune to 1px mouse stair-steps, yet turns promptly on curves & corners.
        const chord = pitch * 0.85;
        let back = rakeTrail[0];
        let walked = 0;
        for (let i = rakeTrail.length - 1; i > 0; i--) {
          const a = rakeTrail[i],
            b = rakeTrail[i - 1];
          walked += Math.hypot(a.x - b.x, a.y - b.y);
          back = b;
          if (walked >= chord) break;
        }
        const targetDir = Math.atan2(smoothed.y - back.y, smoothed.x - back.x);
        let diff =
          ((targetDir - rakeAngle + Math.PI) % (2 * Math.PI)) - Math.PI;
        if (diff < -Math.PI) diff += 2 * Math.PI;
        const responsiveness = Math.abs(diff) > 1.0 ? 0.32 : 0.55;
        const blend = 1 - Math.exp(-sDist / (pitch * responsiveness));
        rakeAngle = stepAngle(rakeAngle, targetDir, blend);
        rakePoint = smoothed;
        showRake = true;
        isRaking = true;
        bed.sweep(prevPoint, smoothed, {
          tool: "rake",
          teeth: stroke.teeth,
          angleA: prevAngle,
          angleB: rakeAngle,
        });
        stroke.path.push(relative(smoothed));
        stroke.angles?.push(rakeAngle);
        draw();
      } else if (stroke.tool === "stylus" || stroke.tool === "smooth") {
        bed.sweep(prev, p, { tool: stroke.tool });
        stroke.path.push(relative(p));
        sandSound(dist / (pitch * seconds), p.x / w, 0, Math.sin(dir));
      }
    }
    prev = p;
  }
  function leave() {
    if (pointer !== undefined) return;
    if (!showRake) return;
    showRake = false;
    draw();
  }
  function finish(e?: PointerEvent) {
    if (pointer === undefined || (e && e.pointerId !== pointer)) return;
    clearTimeout(hold);
    if (e?.type === "pointerup") move(e);
    if (moving >= 0 && samples.length > 1 && e?.type === "pointerup") {
      releaseStone(e.timeStamp);
      foreground.style.cursor = "crosshair";
    } else if (moving < 0 && !stroke && e?.type === "pointerup") {
      if (host.dataset.tool === "rake") {
        const teeth = Number(host.dataset.teeth) || 5;
        sandSound(0, origin.x / w, teeth);
        bed.start();
        bed.sweep(origin, origin, { tool: "rake", teeth, angleA: rakeAngle });
        stroke = {
          tool: "rake",
          teeth,
          path: [relative(origin)],
          angles: [rakeAngle],
        };
      } else if (host.dataset.tool === "stylus") ripple(origin, false);
    }
    if (stroke) {
      strokes.push(stroke);
      onUndo(true);
      if (stroke.tool !== "rake" || stroke.path.length > 1) stopSandSound();
      stroke = undefined;
    }
    isRaking = false;
    trackRake = undefined;
    rakeTrail = [];
    if (e?.pointerType === "touch") showRake = false;
    const id = pointer;
    pointer = undefined;
    if (foreground.hasPointerCapture(id)) foreground.releasePointerCapture(id);
    if (moving >= 0) {
      if (e?.type !== "pointerup") place(moving, samples[0]);
      moving = -1;
      draw();
      foreground.style.cursor = "grab";
    } else if (!frame) {
      draw();
    }
  }
  function undo() {
    finish();
    stopAnimation();
    if (strokes.pop()) restore();
  }
  function clear() {
    finish();
    stopAnimation();
    if (strokes[strokes.length - 1]?.tool === "clear") return;
    strokes.push({ tool: "clear" });
    onUndo(true);
    bed.clear();
    bed.refresh();
  }
  function visibility() {
    if (document.hidden) {
      finish();
      stopAnimation();
    }
  }
  function keyboard(e: KeyboardEvent) {
    if (host.dataset.active !== "true") return;
    if (e.target instanceof HTMLInputElement) return;
    if (
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      e.key.toLowerCase() === "z"
    ) {
      e.preventDefault();
      undo();
    }
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  // Pointer events handle the whole gesture. Suppress browser gestures that
  // otherwise swallow a tap on a control immediately after a swipe.
  foreground.addEventListener("touchstart", (e) => e.preventDefault(), {
    passive: false,
  });
  foreground.addEventListener("pointerdown", down);
  foreground.addEventListener("pointermove", move);
  foreground.addEventListener("pointerup", finish);
  foreground.addEventListener("pointerleave", leave);
  foreground.addEventListener("lostpointercapture", finish);
  window.addEventListener("keydown", keyboard);
  document.addEventListener("visibilitychange", visibility);
  return {
    resize,
    addStone,
    undo,
    clear,
    dispose() {
      finish();
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", keyboard);
      document.removeEventListener("visibilitychange", visibility);
      surface.width = surface.height = 0;
      foreground.width = foreground.height = 0;
      surface.remove();
      foreground.remove();
    },
  };
}
