import { gardenEdges, stoneArt } from "./gardenArt";
import { sandBed, type Point } from "./sand";
import { enableGardenAudio, sandSound, stoneSound } from "./audio";

type Stroke =
  | { tool: "rake" | "smooth"; path: Point[]; width?: number }
  | { tool: "rings"; center: Point; bloom: boolean }
  | { tool: "move"; index: number; center: Point; force: number }
  | { tool: "clear" };

// Normalized coordinates keep the garden editable across resizes and scene changes.
export type GardenSession = { strokes: Stroke[] };

export function buildGarden(
  host: HTMLElement,
  { strokes }: GardenSession,
  onUndo: (value: boolean) => void,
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
        if (s.tool === "rake" || s.tool === "smooth") {
          bed.start();
          let prev = absolute(s.path[0]);
          for (let j = s.tool === "smooth" ? 0 : 1; j < s.path.length; j++) {
            const p = absolute(s.path[j]);
            bed.sweep(prev, p, { tool: s.tool, width: s.width, render: false });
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
    bed = sandBed(surface, pitch);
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
    sandSound(0.7);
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
      foreground.style.cursor = "grabbing";
      draw();
    } else if (host.dataset.smooth === "true") {
      bed.start();
      stroke = { tool: "smooth", path: [relative(origin)] };
      bed.sweep(origin, origin, { tool: "smooth" });
    } else {
      hold = window.setTimeout(() => {
        finish();
        ripple(origin, true);
      }, 475);
    }
  }
  function move(e: PointerEvent) {
    const p = locate(e);
    if (pointer === undefined) {
      foreground.style.cursor = hit(p) >= 0 ? "grab" : "crosshair";
      return;
    }
    if (e.pointerId !== pointer) return;
    const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (
      dist <
      (stroke || (moving >= 0 && samples.length > 1) ? 0.5 : pitch * 0.24)
    )
      return;
    clearTimeout(hold);
    if (moving >= 0) {
      dragStone({ x: p.x - offset.x, y: p.y - offset.y });
      const { x, y } = stones[moving];
      samples.push({ x, y, time: e.timeStamp });
      // Keep the pickup position as well, to restore a cancelled drag.
      if (samples.length > 12) samples.splice(1, 1);
      draw();
    } else {
      if (!stroke) {
        bed.start();
        stroke = {
          tool: "rake",
          path: [relative(origin)],
          width: Number(host.dataset.teeth) / 2 + 0.15,
        };
      }
      if (stroke.tool === "rake" || stroke.tool === "smooth") {
        bed.sweep(prev, p, { tool: stroke.tool, width: stroke.width });
        stroke.path.push(relative(p));
        sandSound(Math.min(1, dist / pitch));
      }
    }
    prev = p;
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
    }
    const id = pointer;
    pointer = undefined;
    if (foreground.hasPointerCapture(id)) foreground.releasePointerCapture(id);
    if (moving >= 0) {
      if (e?.type !== "pointerup") place(moving, samples[0]);
      moving = -1;
      draw();
      foreground.style.cursor = "grab";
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
