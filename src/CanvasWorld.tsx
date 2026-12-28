import { useEffect, useRef } from "react";
import { terrarium, bonsai } from "./plants";
import {
  layer,
  oval,
  seeded,
  type Options,
  type Factory,
  type World,
  type Brush,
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
      frame = 0,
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
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const fixed = reduce.matches || current.current.paused;
      if (current.current.clarity !== clarity) {
        clarity = current.current.clarity;
        dirty = true;
      }
      if (!world || document.hidden || now - last < 32 || (fixed && !dirty))
        return;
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
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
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

function maple(c: Brush) {
  c.beginPath();
  c.moveTo(0, 10);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.67,
      r = 17 - Math.abs(i) * 2;
    for (const [off, len] of [
      [-0.32, 6],
      [-0.22, r * 0.74],
      [-0.13, r * 0.64],
      [0, r],
      [0.13, r * 0.64],
      [0.22, r * 0.74],
      [0.32, 6],
    ]) {
      c.lineTo(Math.sin(a + off) * len, -Math.cos(a + off) * len);
    }
  }
  c.closePath();
  c.fill();
  c.strokeStyle = "#58250e88";
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(0, 13);
  c.lineTo(0, -12);
  c.stroke();
}

export function Atmosphere({
  scene,
  season,
  snow,
  rain,
  speed,
  paused,
  live,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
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
    let frame = 0,
      last = 0,
      t = 0,
      w = 0,
      h = 0,
      shadow: HTMLCanvasElement;
    const flecks = Array.from({ length: 130 }, () => ({
      x: rand(),
      y: rand(),
      v: 0.54 + rand(),
      p: rand() * 6.28,
    }));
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
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (
        document.hidden ||
        (last && (paused || reduce.matches || now - last < 42))
      )
        return;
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
      const snowing = snow || (season === 3 && !live && !rain);
      const count = snowing
        ? 110
        : season === 3
          ? 0
          : garden
            ? 14
            : season === 0
              ? 15
              : season === 2
                ? 10
                : 4;
      for (let i = 0; i < count; i++) {
        const f = flecks[i],
          u = (f.y + t * f.v * 0.043) % 1;
        c.save();
        c.translate(f.x * w + Math.sin(t * 0.5 + f.p) * 31, u * (h + 50) - 25);
        c.rotate(f.p + t * f.v * 0.71);
        c.globalAlpha = Math.sin(Math.PI * u) * 0.8;
        if (snowing) oval(c, 0, 0, 2 * f.v, 2 * f.v, "white");
        else if (season === 2 || garden) {
          c.scale(0.7 * f.v, 0.74 * Math.cos(t + f.p));
          c.fillStyle =
            season === 2 ? "#b4481d" : season === 0 ? "#c67955" : "#70924a";
          maple(c);
        } else oval(c, 0, 0, 4, 2, season === 0 ? "#ffc3da" : "#f7f295");
        c.restore();
      }
      if (rain && (scene === "ocean" || garden)) {
        c.strokeStyle = "#def7ff99";
        c.beginPath();
        for (const f of flecks) {
          const y = ((f.y + t * f.v) % 1) * h;
          c.moveTo(w * f.x, y);
          c.lineTo(w * f.x - 3, y + 16);
        }
        c.stroke();
      }
    }
    if (interior) return;
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    frame = requestAnimationFrame(draw);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [scene, season, snow, rain, speed, paused, live]);
  return (
    <canvas className="atmosphere" key={scene} ref={ref} aria-hidden="true" />
  );
}
