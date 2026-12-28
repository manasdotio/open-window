import type { Point } from "./koi";

export type TouchHandlers = {
  press: (p: Point) => void;
  tap: (p: Point, feed: boolean) => void;
  drag: (p: Point, quick: boolean) => void;
  active: () => boolean;
};
export function attachGestures(
  canvas: HTMLCanvasElement,
  handlers: TouchHandlers,
) {
  let hold = 0;
  let press: (Point & { id: number }) | undefined;
  let last: Point = { x: 0, y: 0 };
  let lastTime = 0;
  let dragging = false;
  let quickUntil = 0;
  function release() {
    clearTimeout(hold);
    press = undefined;
    dragging = false;
    quickUntil = 0;
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || !handlers.active()) return;
    canvas.setPointerCapture(e.pointerId);
    press = { x: e.clientX, y: e.clientY, id: e.pointerId };
    handlers.press(press);
    last = press;
    lastTime = e.timeStamp;
    hold = window.setTimeout(() => {
      if (press && handlers.active()) handlers.tap(press, true);
      release();
    }, 450);
  };
  canvas.onpointermove = (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!handlers.active()) {
      release();
      return;
    }
    const p = { x: e.clientX, y: e.clientY };
    if (!dragging && Math.hypot(p.x - press.x, p.y - press.y) < 10) return;
    clearTimeout(hold);
    dragging = true;
    const distance = Math.hypot(p.x - last.x, p.y - last.y);
    if (distance < 5) return;
    const speed = distance / Math.max(8, e.timeStamp - lastTime);
    if (speed > 0.79) quickUntil = e.timeStamp + 155;
    // Sample the whole sweep even when a device coalesces pointer events.
    const steps = Math.ceil(distance / 48);
    for (let i = 1; i <= steps; i++) {
      handlers.drag(
        {
          x: last.x + ((p.x - last.x) * i) / steps,
          y: last.y + ((p.y - last.y) * i) / steps,
        },
        e.timeStamp < quickUntil,
      );
    }
    lastTime = e.timeStamp;
    last = p;
  };
  canvas.onpointerup = (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!dragging && handlers.active())
      handlers.tap({ x: e.clientX, y: e.clientY }, e.altKey);
    release();
  };
  canvas.onlostpointercapture = canvas.onpointercancel = release;
  canvas.oncontextmenu = (e) => e.preventDefault();
  return release;
}
