import { pondSplash } from "./audio";
import { attachGestures } from "./pondGestures";
import type {
  createPond,
  PondInput,
  PondOutput,
  PondState,
  PondView,
} from "./pond";

export function buildPond(
  host: HTMLElement,
  read: () => PondState,
  ready: () => void,
  unavailable: () => void,
) {
  let canvas = document.createElement("canvas");
  host.prepend(canvas);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let active = true;
  let disposed = false;
  let worker: Worker | undefined;
  let local: ReturnType<typeof createPond> | undefined;
  // Only send structured data. React props also contain callbacks and elements.
  function snapshot(): PondView {
    const { banks, population, schools, rain, period, paused, climate } =
      read();
    return {
      banks,
      population,
      schools,
      rain,
      period,
      paused,
      climate,
      width: host.clientWidth,
      height: host.clientHeight,
      ratio: devicePixelRatio,
      reduced: reduce.matches,
      active: active && !document.hidden,
    };
  }
  function receive(event: PondOutput) {
    if (disposed) return;
    switch (event.type) {
      case "ready":
        ready();
        break;
      case "splash":
        pondSplash(event.x, event.strength);
        break;
      case "pick":
        window.dispatchEvent(
          new CustomEvent("pick-koi", { detail: event.name }),
        );
        break;
    }
  }
  function send(event: PondInput) {
    if (worker) worker.postMessage(event);
    else local?.input(event);
  }
  function bind() {
    return attachGestures(canvas, {
      active: () => active && !read().paused,
      press: (point) => send({ type: "press", point }),
      tap: (point, flag) => send({ type: "tap", point, flag }),
      drag: (point, flag) => send({ type: "drag", point, flag }),
    });
  }
  let release = bind();
  async function fallback() {
    if (disposed) return;
    if (worker) {
      worker.terminate();
      worker = undefined;
      // A transferred canvas cannot be reclaimed on the main thread.
      release();
      const next = document.createElement("canvas");
      canvas.replaceWith(next);
      canvas = next;
      release = bind();
    }
    try {
      const { createPond } = await import("./pond");
      if (!disposed) local = createPond(canvas, snapshot(), receive);
    } catch (error) {
      if (disposed) return;
      console.error("Unable to load Koi Pond", error);
      unavailable();
    }
  }
  try {
    if (typeof Worker !== "undefined" && canvas.transferControlToOffscreen) {
      worker = new Worker(new URL("./pond.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => receive(data);
      worker.onerror = () => void fallback();
      const surface = canvas.transferControlToOffscreen();
      worker.postMessage({ type: "init", canvas: surface, view: snapshot() }, [
        surface,
      ]);
    } else void fallback();
  } catch {
    void fallback();
  }
  const update = () => send({ type: "state", view: snapshot() });
  const feed = () => send({ type: "feed" });
  const observer = new ResizeObserver(update);
  observer.observe(host);
  host.addEventListener("feed", feed);
  document.addEventListener("visibilitychange", update);
  reduce.addEventListener("change", update);
  return {
    update,
    setActive(next: boolean) {
      if (next === active) return;
      active = next;
      update();
    },
    dispose() {
      disposed = true;
      worker?.terminate();
      local?.dispose();
      release();
      observer.disconnect();
      host.removeEventListener("feed", feed);
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener("change", update);
      canvas.remove();
    },
  };
}
