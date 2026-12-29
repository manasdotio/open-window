import { seasonalParticles } from "./particles";
import { visibleFrames } from "./visibleFrames";
import { frameLimiter } from "./frameRate";
import { useEffect, useRef } from "react";
import { terrarium, bonsai } from "./plants";
import {
  layer,
  oval,
  seeded,
  type Options,
  type Factory,
  type World,
} from "./landscape";
import { scenes, type SceneName } from "./preferences";
const worlds = {
  fireplace: async () => (await import("./fireplace")).fireplace,
  terrarium: async () => terrarium,
  stars: async () => (await import("./stars")).stars,
  ocean: async () => (await import("./ocean")).ocean,
  window: async () => (await import("./rainWindow")).rainWindow,
};
export type NewScene = keyof typeof worlds;
export function isNew(scene: SceneName): scene is NewScene {
  return Object.hasOwn(worlds, scene);
}
type Props = Options & { scene: SceneName; paused: boolean };
export function CanvasWorld(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null),
    current = useRef({ ...props });
  Object.assign(current.current, props);
  const { scene } = props;
  const backdrop = scene === "ocean" || scene === "window" ? props.period : "";
  useEffect(() => {
    if (!isNew(scene)) return;
    const el = ref.current!,
      c = el.getContext("2d", { alpha: false })!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let factory: Factory,
      world: World,
      time = 0,
      last = 0,
      dirty = true,
      clarity = -1;
    function resize() {
      if (!el.clientWidth || !el.clientHeight) return;
      const ratio = Math.min(
        1.6,
        devicePixelRatio,
        Math.sqrt(1800000 / (el.clientWidth * el.clientHeight)),
      );
      const w = Math.round(el.clientWidth * ratio),
        h = Math.round(el.clientHeight * ratio);
      if (world && el.width === w && el.height === h) return;
      el.width = w;
      el.height = h;
      world = factory(c, w, h, current.current);
      dirty = true;
    }
    const observer = new ResizeObserver(resize);
    let disposed = false;
    void worlds[scene]()
      .then((build) => {
        if (disposed) return;
        factory = build;
        observer.observe(el);
        resize();
      })
      .catch(() => {
        if (!disposed) current.current.notify("Unable to load this scene.");
      });
    const due = frameLimiter();
    function draw(now: number) {
      const fixed = reduce.matches || current.current.paused;
      if (current.current.clarity !== clarity) {
        clarity = current.current.clarity;
        dirty = true;
      }
      if (!world || (fixed && !dirty) || !due(now, current.current.fps || 30)) return;
      const dt = fixed
        ? 0
        : Math.min(0.075, (now - last) / 1000) * current.current.speed;
      last = now;
      time += dt;
      dirty = false;
      world.draw(time, dt);
    }
    function point(e: PointerEvent) {
      if (!e.isPrimary || !world) return;
      const down = e.type === "pointerdown";
      if (down) {
        if (e.button !== 0) return;
        el.setPointerCapture(e.pointerId);
      } else if (!el.hasPointerCapture(e.pointerId)) return;
      world.touch?.(
        (e.clientX * el.width) / el.clientWidth,
        (e.clientY * el.height) / el.clientHeight,
        down,
      );
      dirty = true;
    }
    function action(e: Event) {
      world?.action?.((e as CustomEvent<string>).detail);
      dirty = true;
    }
    el.addEventListener("pointerdown", point);
    el.addEventListener("pointermove", point);
    el.addEventListener("world-action", action);
    const stop = visibleFrames(draw);
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      el.width = el.height = 0;
      el.removeEventListener("pointerdown", point);
      el.removeEventListener("pointermove", point);
      el.removeEventListener("world-action", action);
    };
  }, [scene, backdrop]);
  return (
    <section className="scene active art" aria-label={scenes[scene]}>
      <canvas ref={ref} />
    </section>
  );
}

export function Tree({ growth, season }: { growth: number; season: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 560, 490);
    c.drawImage(bonsai(growth, season), 0, 0);
  }, [growth, season]);
  return (
    <canvas
      className="bonsai"
      ref={ref}
      width={560}
      height={490}
      aria-label={"Bonsai grown with " + growth + " focus minutes"}
    />
  );
}

export function Atmosphere({
  scene,
  season,
  snow,
  rain,
  speed,
  fps,
  paused,
  live,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const rate = useRef(fps);
  rate.current = fps;
  useEffect(() => {
    const el = ref.current!,
      c = el.getContext("2d")!,
      reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const garden = scene === "garden",
      interior = [
        "window",
        "fireplace",
        "terrarium",
        "cabin",
        "stars",
      ].includes(scene);
    const rand = seeded(231);
    let last = 0,
      t = 0,
      w = 0,
      h = 0,
      shadow: HTMLCanvasElement;
    const particles = seasonalParticles(rand);
    function resize() {
      if (w === el.clientWidth && h === el.clientHeight) return;
      w = el.width = el.clientWidth;
      h = el.height = el.clientHeight;
      if (garden) {
        const ctx = layer(w, h);
        ctx.fillStyle = ctx.strokeStyle = "#35290e";
        ctx.lineWidth = 5;
        for (const corner of [0, 1]) {
          ctx.save();
          if (corner) {
            ctx.translate(w, h);
            ctx.rotate(Math.PI);
          }
          for (let j = 0; j < 4; j++) {
            ctx.save();
            ctx.rotate(0.2 + j * 0.36);
            const len = Math.min(w, h) * (0.32 + rand() * 0.28);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(len * 0.5, -38, len, 0);
            ctx.stroke();
            for (let i = 0; i < 20; i++)
              oval(
                ctx,
                len * (0.17 + 0.043 * i),
                i % 2 ? -43 : 5,
                30 + rand() * 35,
                4 + rand() * 6,
                "#35290e",
                i % 2 ? -0.6 : 0.65,
              );
            ctx.restore();
          }
          ctx.restore();
        }
        const soft = layer(w, h);
        soft.filter = "blur(5px)";
        soft.drawImage(ctx.canvas, 0, 0);
        shadow = soft.canvas;
      }
      last = 0;
    }
    const due = frameLimiter();
    function draw(now: number) {
      if ((last && (paused || reduce.matches)) || !due(now, rate.current || 20)) return;
      t += Math.min((now - last) / 1000, 0.08) * speed;
      last = now;
      c.clearRect(0, 0, w, h);
      if (shadow) {
        c.save();
        c.globalAlpha = 0.17;
        c.drawImage(
          shadow,
          -12 + Math.sin(t * 0.66) * 9,
          -10 + Math.cos(t * 0.7) * 8,
          w + 24,
          h + 20,
        );
        c.restore();
      }
      particles(c, w, h, t, { season, snow, rain, live }, scene);
    }
    if (interior) return;
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const stop = visibleFrames(draw);
    return () => {
      observer.disconnect();
      stop();
      el.width = el.height = 0;
    };
  }, [scene, season, snow, rain, speed, paused, live]);
  return (
    <canvas className="atmosphere" key={scene} ref={ref} aria-hidden="true" />
  );
}
