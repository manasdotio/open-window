import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { Check, Lock, X } from "lucide-react";
import { paintHouse } from "./glasshouse";
import { drawPot, flower, insect } from "./greenhouseArt";
import {
  flowers,
  layout,
  progress,
  readCollection,
  visitors,
  type Collection,
  type Pot,
} from "./greenhouseState";
import { oval, seeded, stroke, type Options } from "./landscape";
import { readJSON, saveStorage } from "./preferences";
import "./greenhouse.css";

export type GreenhouseTools = { water(): void; seeds(): void };
type Props = Options & {
  paused: boolean;
  ref: Ref<GreenhouseTools>;
  onReady: () => void;
};

function Picture({ plant, visitor }: { plant?: number; visitor?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.resetTransform();
    c.clearRect(0, 0, 128, 128);
    c.scale(2, 2);
    if (plant !== undefined) flower(c, plant, 32, 32, 28);
    if (visitor !== undefined) insect(c, visitor);
  }, [plant, visitor]);
  return (
    <canvas
      ref={ref}
      width={128}
      height={128}
      className="specimen"
      aria-hidden="true"
    />
  );
}

function PotArt({ pot, amount }: { pot: Pot; amount: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 480, 768);
    c.save();
    c.scale(2, 2);
    drawPot(c, pot, pot.kind < 0 ? 0 : amount / flowers[pot.kind].needs);
    c.restore();
  }, [pot, amount]);
  return <canvas ref={ref} width={480} height={768} aria-hidden="true" />;
}

function GlassRain({
  w,
  h,
  paused,
  speed,
  snow,
}: {
  w: number;
  h: number;
  paused: boolean;
  speed: number;
  snow: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    const rand = seeded(613);
    const drops = Array.from({ length: Math.round((w * h) / 2300) }, () => ({
      x: rand() * w,
      y: rand(),
      v: rand(),
      size: 1 + 3 * rand(),
    }));
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      t = 0;
    function paint(now: number) {
      if (!paused && !reduce.matches) frame = requestAnimationFrame(paint);
      if (last && now - last < 40) return;
      t += Math.min(0.08, (now - last) / 1000) * speed;
      last = now;
      c.clearRect(0, 0, w, h);
      for (const d of drops) {
        const y =
          ((d.y + t * (snow ? 0.08 : d.v > 0.55 ? 0.06 : 0) * d.v) % 1) *
            (h + 30) -
          10;
        const x = d.x + Math.sin(y * 0.063 + d.v) * (snow ? 15 : 1);
        if (snow) oval(c, x, y, d.size, d.size, "#fffdefba");
        else {
          if (d.v > 0.55) stroke(c, x, y, x, y - 21 * d.v, d.size, "#edfffe35");
          oval(c, x, y, d.size, d.size * 1.36, "#33556b60");
          oval(c, x, y + 1, d.size * 0.87, d.size, "#ffffff83");
          oval(
            c,
            x - 1,
            y - d.size * 0.56,
            d.size * 0.41,
            d.size * 0.38,
            "#fff",
          );
        }
      }
    }
    paint(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [w, h, paused, speed, snow]);
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      className="glass-rain"
      aria-hidden="true"
    />
  );
}

export function Greenhouse({
  ref,
  period,
  season,
  growth,
  rain,
  snow,
  paused,
  speed,
  onReady,
  notify,
}: Props) {
  const [collection, setCollection] = useState(() =>
    readCollection(growth, readJSON<Collection | null>("greenhouse", null)),
  );
  const { pots, blooms, friends } = collection;
  const [slot, select] = useState(0);
  const [wet, setWet] = useState<number[]>([]);
  const [pour, setPour] = useState(0);
  const [drag, setDrag] = useState<{ index: number; dx: number; dy: number }>();
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);
  const house = useRef<HTMLCanvasElement>(null);
  const seeds = useRef<HTMLDivElement>(null);
  const [{ w, h }, resize] = useState(() => ({
    w: innerWidth,
    h: innerHeight,
  }));
  const scene = layout(w, h);
  const { width, upper, bottom } = scene;
  useLayoutEffect(() => {
    const canvas = house.current!;
    const observer = new ResizeObserver(() => {
      resize({ w: canvas.clientWidth, h: canvas.clientHeight });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const canvas = house.current!;
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt(2400000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const c = canvas.getContext("2d", { alpha: false })!;
    c.scale(ratio, ratio);
    paintHouse(c, w, h, period, season, rain, snow);
    onReady();
  }, [w, h, period, season, rain, snow, onReady]);
  useEffect(() => {
    const newBlooms = pots.filter(
      (p) =>
        p.kind >= 0 &&
        !blooms.includes(p.kind) &&
        progress(p, growth) === flowers[p.kind].needs,
    );
    if (newBlooms.length) {
      setCollection({
        ...collection,
        blooms: [...new Set([...blooms, ...newBlooms.map((p) => p.kind)])],
      });
    } else saveStorage("greenhouse", JSON.stringify(collection));
  }, [collection, growth]);
  useEffect(() => {
    if (!wet.length) return;
    const id = window.setTimeout(() => setWet([]), 1200);
    return () => clearTimeout(id);
  }, [wet]);
  function open(index: number) {
    select(index);
    seeds.current?.showPopover();
  }
  function water(index?: number) {
    const targets = pots.flatMap((p, i) =>
      p.kind >= 0 && (index === undefined || index === i) ? [i] : [],
    );
    if (!targets.length) {
      open(index ?? 0);
      return;
    }
    setWet(targets);
    setPour((n) => n + 1);
    const next = pots.map((p, i) =>
      targets.includes(i)
        ? { ...p, water: Math.min(flowers[p.kind].needs, p.water + 1) }
        : p,
    );
    setCollection({ ...collection, pots: next });
    if (index !== undefined) {
      const p = next[index],
        f = flowers[p.kind],
        left = f.needs - progress(p, growth);
      notify(
        left
          ? f.name + " · " + left + (left === 1 ? " more drop" : " more drops")
          : f.name + " in bloom",
      );
    } else notify("All plants watered");
  }
  useImperativeHandle(ref, () => ({
    seeds: () =>
      open(
        Math.max(
          0,
          pots.findIndex((p) => p.kind < 0),
        ),
      ),
    water: () => water(),
  }));
  function swap(i: number, j: number) {
    if (i === j || j < 0) return;
    const next = pots.slice();
    [next[i], next[j]] = [next[j], next[i]];
    setCollection({ ...collection, pots: next });
    setWet([]);
    select(j);
  }
  const selected = pots[slot];
  const positions = [
    [w * 0.39, upper - width * 1.52],
    [scene.pots[4].x - width * 0.27, bottom - width * 0.57],
    [scene.pots[2].x + width * 0.418, bottom - width * 0.07],
  ];
  return (
    <>
      <section
        className="scene active glasshouse"
        aria-label="Little Greenhouse"
        data-still={paused}
      >
        <canvas ref={house} aria-hidden="true" />
        {(rain || snow) && (
          <GlassRain
            w={w}
            h={Math.max(1, Math.round(upper - width * 0.45))}
            paused={paused}
            speed={speed}
            snow={snow && !rain}
          />
        )}
        {scene.pots.map(({ x, y }, i) => {
          const p = pots[i],
            f = flowers[p.kind];
          const dragging = drag?.index === i;
          const label = f ? "Water " + f.name : "Plant seeds";
          return (
            <button
              key={i}
              className="flowerpot"
              aria-label={label + " in pot " + (i + 1)}
              style={{
                left: x - width / 2,
                top: y - width * 1.6,
                width,
                height: width * 1.6,
                ...(dragging
                  ? {
                      transform:
                        "translate(" + drag.dx + "px," + drag.dy + "px)",
                      zIndex: 3,
                    }
                  : {}),
              }}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                moved.current = false;
                start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const a = start.current;
                if (
                  !a ||
                  a.id !== e.pointerId ||
                  !e.currentTarget.hasPointerCapture(a.id)
                )
                  return;
                const dx = e.clientX - a.x,
                  dy = e.clientY - a.y;
                if (dragging || Math.hypot(dx, dy) > 7)
                  setDrag({ index: i, dx, dy });
              }}
              onPointerCancel={() => {
                start.current = null;
                setDrag(undefined);
              }}
              onPointerUp={(e) => {
                const a = start.current;
                if (!a || a.id !== e.pointerId) return;
                start.current = null;
                setDrag(undefined);
                if (
                  dragging ||
                  Math.hypot(e.clientX - a.x, e.clientY - a.y) > 7
                ) {
                  moved.current = true;
                  swap(
                    i,
                    scene.pots.findIndex(
                      (pos) =>
                        Math.abs(e.clientX - pos.x) < width * 0.54 &&
                        e.clientY <= pos.y + 12 &&
                        e.clientY > pos.y - width * 1.62,
                    ),
                  );
                }
              }}
              onClick={(e) => {
                if (!moved.current || e.detail === 0) water(i);
              }}
            >
              <PotArt pot={p} amount={progress(p, growth)} />
              {!f && (
                <span className="sow" aria-hidden="true">
                  +
                </span>
              )}
              {wet.includes(i) && (
                <span key={pour} className="watering" aria-hidden="true">
                  {Array.from({ length: 11 }, (_, j) => (
                    <i
                      key={j}
                      style={{
                        left: 22 + ((j * 37) % 56) + "%",
                        animationDelay: j * 0.048 + "s",
                      }}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
        {visitors.map((name, i) => (
          <button
            key={name}
            className={"visitor visitor-" + i}
            aria-label={"Meet " + name}
            style={{
              left: positions[i][0],
              top: positions[i][1],
              animationDuration: (i === 0 ? 14 : 28) / speed + "s",
            }}
            onClick={() => {
              if (!friends.includes(i)) {
                setCollection({ ...collection, friends: [...friends, i] });
                notify(name + " added to your journal");
              } else notify(name + " · Recorded in your journal");
            }}
          >
            <Picture visitor={i} />
          </button>
        ))}
      </section>
      <div
        ref={seeds}
        className="panel nursery"
        popover="auto"
        id="seed-box"
        role="dialog"
        aria-label="Seed box"
      >
        <div className="panel-title">
          <strong>Seed box</strong>
          <button aria-label="Close seed box" popoverTarget="seed-box">
            <X />
          </button>
        </div>
        <label>
          Pot
          <select value={slot} onChange={(e) => select(+e.target.value)}>
            {pots.map((p, i) => (
              <option key={i} value={i}>
                {i + 1} · {flowers[p.kind]?.name ?? "Empty"}
              </option>
            ))}
          </select>
        </label>
        <div className="seed-grid">
          {flowers.map((f, i) => (
            <button
              key={i}
              disabled={growth < f.unlock || selected.kind === i}
              onClick={() => {
                const next = pots.slice();
                next[slot] = {
                  ...selected,
                  kind: i,
                  water: 0,
                  planted: growth,
                };
                setCollection({ ...collection, pots: next });
                setWet([]);
                seeds.current?.hidePopover();
                notify(f.name + " planted · Tap to water");
              }}
            >
              <Picture plant={i} />
              {f.name}
              <span>
                {growth < f.unlock ? (
                  <>
                    <Lock />
                    {f.unlock} min
                  </>
                ) : selected.kind === i ? (
                  "Planted"
                ) : (
                  f.needs + " drops"
                )}
              </span>
            </button>
          ))}
        </div>
        <small>
          {selected.kind >= 0 ? "Choosing a seed replaces this plant. " : ""}
          Each watering or completed focus minute adds one drop.
        </small>
        <label>
          Pot color
          <select
            value={selected.style}
            onChange={(e) =>
              setCollection({
                ...collection,
                pots: pots.map((p, i) =>
                  i === slot ? { ...p, style: +e.target.value } : p,
                ),
              })
            }
          >
            {["Clay", "Celadon", "Terracotta", "Sandstone", "Slate"].map(
              (name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          Move to
          <select value={slot} onChange={(e) => swap(slot, +e.target.value)}>
            {pots.map((_, i) => (
              <option key={i} value={i}>
                Pot {i + 1}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="panel nursery"
        id="field-book"
        popover="auto"
        role="dialog"
        aria-label="Greenhouse journal"
      >
        <div className="panel-title">
          <strong>Greenhouse journal</strong>
          <button aria-label="Close journal" popoverTarget="field-book">
            <X />
          </button>
        </div>
        <h3>
          Flowers · {blooms.length} of {flowers.length}
        </h3>
        {flowers.map((f, i) => {
          const growing = pots.filter((p) => p.kind === i);
          const amount = Math.max(
            0,
            ...growing.map((p) => progress(p, growth)),
          );
          return (
            <div className="entry" key={i}>
              <Picture plant={i} />
              {f.name}
              <span>
                {blooms.includes(i) ? (
                  <>
                    <Check />
                    Bloomed
                  </>
                ) : growth < f.unlock ? (
                  <>
                    <Lock />
                    {f.unlock - growth} min left
                  </>
                ) : growing.length ? (
                  amount + " / " + f.needs + " drops"
                ) : (
                  "Ready to plant"
                )}
              </span>
            </div>
          );
        })}
        <h3>
          Visitors · {friends.length} of {visitors.length}
        </h3>
        {visitors.map((v, i) => (
          <div key={i} className="entry">
            <Picture visitor={i} />
            {v}
            <span>
              {friends.includes(i) ? (
                <>
                  <Check />
                  Recorded
                </>
              ) : (
                "Find me"
              )}
            </span>
          </div>
        ))}
        <small>
          {growth} focus minutes completed. Finish a session in any scene to
          grow every plant and unlock rare seeds.
        </small>
      </div>
    </>
  );
}
