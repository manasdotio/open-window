import { gardenEdges, stoneArt } from "./gardenArt";
import { sandBed, type Point } from "./sand";
import {
  enableGardenAudio,
  sandSound,
  stopSandSound,
  stoneSound,
} from "./audio";

type Stroke =
  | {
      tool: "rake" | "stylus" | "smooth";
      path: Point[];
      width?: number;
      teeth?: number;
      angles?: number[];
    }
  | { tool: "rings"; center: Point; bloom: boolean }
  | { tool: "move"; index: number; center: Point; force: number }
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
    lift = 0.065,
    position: Point = stones[flying],
  ) {
    c.clearRect(0, 0, w, h);
    stones.forEach(({ image, x, y }, i) => {
      if (i !== flying)
        c.drawImage(image, x - image.width / 2, y - image.height / 2);
    });
    if (flying >= 0) {
      const { image, r } = stones[flying];
      const { x, y } = position;
      const size = image.width * (1 + lift);
      c.fillStyle = "#51301847";
      c.beginPath();
      c.ellipse(x, y + r * lift, r * 0.94, r * 0.78, 0, 0, Math.PI * 2);
      c.fill();
      c.drawImage(image, x - size / 2, y - size / 2 - lift * r * 2, size, size);
    }
    c.drawImage(edges, 0, 0);
    drawRake();
  }
  function restore() {
    centers.forEach((p, i) => place(i, p));
    let lastClear = strokes.length - 1;
    while (lastClear >= 0 && strokes[lastClear].tool !== "clear") lastClear--;
    if (lastClear < 0) bed.reset(centers);
    else bed.clear();
    strokes.forEach((s, i) => {
      if (s.tool === "move") {
        place(s.index, absolute(s.center));
        if (i > lastClear) {
          bed.start();
          bed.impact(stones[s.index], s.force, 1, false);
        }
      } else if (i > lastClear) {
        if (s.tool === "rings") {
          bed.start();
          bed.rings(absolute(s.center), s.bloom, 1, false);
        }
        if (s.tool === "rake" || s.tool === "stylus" || s.tool === "smooth") {
          bed.start();
          let prev = absolute(s.path[0]);
          for (let j = s.tool === "smooth" ? 0 : 1; j < s.path.length; j++) {
            const p = absolute(s.path[j]);
            bed.sweep(prev, p, {
              tool: s.tool,
              width: s.width,
              teeth: s.teeth,
              angleA: s.angles?.[j - 1],
              angleB: s.angles?.[j],
              render: false,
            });
            prev = p;
          }
        }
      }
    });
    bed.refresh();
    draw();
    onUndo(strokes.length > 0);
  }
  function resize() {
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
    stones = centers.map((p, i) => {
      const r = [4.77, 3.86, 2.4, 1.15, 1.94, 0.88][i] * pitch;
      return { ...p, r, ...stoneArt(r, i + 1) };
    });
    edges = gardenEdges(w, h, pitch);
    restore();
  }
  function stopAnimation() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    const s = strokes[strokes.length - 1];
    if (s?.tool === "rings") bed.rings(absolute(s.center), s.bloom);
    if (s?.tool === "move") {
      bed.impact(stones[s.index], s.force);
      draw();
    }
  }
  function scatter(stone: Stone, force: number, t: number) {
    // Each grain follows the same arc across frames, with a different range.
    for (let i = 0; i < 48 + force * 76; i++) {
      const angle = i * 2.39996;
      const travel =
        (1 - (1 - t) ** 2) * (1.7 + force * 4) * (0.35 + ((i * 37) % 73) / 73);
      const d = stone.r + travel * pitch;
      const x = stone.x + Math.cos(angle) * d,
        y = stone.y + Math.sin(angle) * d;
      const z = 4 * t * (1 - t) * pitch * (0.5 + force) * (1 + (i % 4) * 0.36);
      const size = pitch * (0.065 + (i % 4) * 0.035);
      c.globalAlpha = 1 - t * t;
      c.fillStyle = "#54331766";
      c.fillRect(x, y, size, size);
      c.fillStyle = i % 3 ? "#fff1bc" : "#926336";
      c.fillRect(x, y - z, size, size);
    }
    c.globalAlpha = 1;
  }
  function releaseStone(time: number) {
    const index = moving,
      stone = stones[index];
    const from = { x: stone.x, y: stone.y };
    // Use only recent travel. Pausing before release puts the stone down
    // precisely, even after a fast drag across the garden.
    const first = samples.find((s) => time - s.time <= 95);
    const dx = first ? stone.x - first.x : 0,
      dy = first ? stone.y - first.y : 0;
    const length = Math.hypot(dx, dy);
    const speed = first
      ? length / (pitch * Math.max(30, time - first.time))
      : 0;
    const force = Math.min(1, Math.max(0, (speed - 0.031) * 12));
    const range = Math.min(pitch * force * 11, Math.min(w, h) * 0.24);
    // Sweep to the first obstacle before animating so an interrupted throw
    // and its undo history always agree on the landing spot.
    const steps = Math.ceil(range / (pitch * 0.4));
    for (let i = 1; i <= steps; i++) {
      const distance = (range * i) / steps;
      const next = {
        x: from.x + (dx * distance) / length,
        y: from.y + (dy * distance) / length,
      };
      dragStone(next);
      if (Math.hypot(stone.x - next.x, stone.y - next.y) > 0.01) break;
    }
    const target = { x: stone.x, y: stone.y };
    strokes.push({ tool: "move", index, center: relative(target), force });
    onUndo(true);
    moving = -1;
    bed.start();
    const start = performance.now();
    const flight = force > 0 ? 100 + force * 140 : 0;
    let landed = false;
    const tick = (now: number) => {
      const elapsed = reduce.matches ? Infinity : Math.max(0, now - start);
      if (elapsed < flight) {
        const u = elapsed / flight;
        draw(index, 0.065 * (1 - u) + force * 0.65 * u * (1 - u), {
          x: from.x + (target.x - from.x) * u,
          y: from.y + (target.y - from.y) * u,
        });
      } else {
        if (!landed) {
          stoneSound(force, stone.r / pitch);
          landed = true;
        }
        const t = Math.min(1, (elapsed - flight) / (360 + force * 180));
        bed.impact(stone, force, 1 - (1 - t) ** 3);
        draw();
        if (t === 1) {
          frame = 0;
          return;
        }
        scatter(stone, force, t);
      }
      frame = requestAnimationFrame(tick);
    };
    tick(start);
  }
  function ripple(center: Point, bloom: boolean) {
    strokes.push({ tool: "rings", center: relative(center), bloom });
    onUndo(true);
    sandSound(0.55, center.x / w, true);
    bed.start();
    const start = performance.now();
    const tick = (now: number) => {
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
      if (Math.hypot(s.x - p.x, s.y - p.y) < s.r * 0.98) return i;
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
      isRaking = false;
      foreground.style.cursor = "none";
      draw();
      hold = window.setTimeout(() => {
        finish();
        ripple(origin, true);
      }, 475);
    }
  }
  function move(e: PointerEvent) {
    const p = locate(e);
    if (pointer === undefined) {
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
    const minDist = isRakeGesture
      ? stroke
        ? Math.max(4, pitch * 0.28)
        : Math.max(5, pitch * 0.42)
      : stroke || (moving >= 0 && samples.length > 1)
        ? 0.5
        : pitch * 0.24;
    if (dist < minDist) return;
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
          width: teeth / 2 + 0.15,
          teeth,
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
          width: stroke.width,
          teeth: stroke.teeth,
          angleA: prevAngle,
          angleB: rakeAngle,
        });
        stroke.path.push(relative(smoothed));
        stroke.angles?.push(rakeAngle);
        sandSound(Math.min(1, sDist / pitch), smoothed.x / w);
        draw();
      } else if (stroke.tool === "stylus" || stroke.tool === "smooth") {
        bed.sweep(prev, p, { tool: stroke.tool, width: stroke.width });
        stroke.path.push(relative(p));
        sandSound(Math.min(1, dist / pitch), p.x / w);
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
    if (moving >= 0 && e?.type === "pointerup") move(e);
    if (moving >= 0 && samples.length > 1 && e?.type === "pointerup") {
      releaseStone(e.timeStamp);
      foreground.style.cursor = "crosshair";
    } else if (!stroke && e?.type === "pointerup") {
      const p = moving < 0 ? origin : stones[moving];
      ripple(p, false);
    }
    if (stroke) {
      strokes.push(stroke);
      onUndo(true);
      stroke = undefined;
      stopSandSound();
    }
    isRaking = false;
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
    } else {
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
  return {
    undo,
    clear,
    dispose() {
      finish();
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("keydown", keyboard);
      surface.remove();
      foreground.remove();
    },
  };
}
