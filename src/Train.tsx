import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CloudRain,
  LampWallUp,
  Ticket,
  TrainFront,
  X,
  Blinds,
} from "lucide-react";
import type { useTimer } from "./useTimer";
import { routes } from "./journey";
import { saveStorage, storage } from "./preferences";
import { setRailMotion } from "./audio";
import { visibleFrames } from "./visibleFrames";
import { frameLimiter } from "./frameRate";
import { scenery, type ViewState } from "./trainView";
import "./train.css";

type Ride = {
  route: number;
  setRoute: (id: number) => void;
  timer: ReturnType<typeof useTimer>;
  shade: number;
  setShade: (id: number) => void;
  lamp: boolean;
  switchLamp: () => void;
  rain: boolean;
  rainSound: boolean;
  liveRain: boolean;
  toggleRain: () => void;
  resume: () => void;
};
type TrainProps = Ride &
  Omit<ViewState, "seconds"> & {
    fps: number;
    sleeping: boolean;
    onReady: () => void;
    notify: (text: string) => void;
  };

export function TrainControls({
  rainSound,
  liveRain,
  toggleRain,
  lamp,
  switchLamp,
}: Ride) {
  return (
    <>
      <button popoverTarget="journey">
        <TrainFront />
        <span>Journey</span>
      </button>
      <button onClick={toggleRain} aria-pressed={rainSound}>
        <CloudRain />
        <span>{liveRain ? "Rain audio" : "Rain"}</span>
      </button>
      <button onClick={switchLamp} aria-pressed={lamp}>
        <LampWallUp />
        <span>Lamp</span>
      </button>
      <button popoverTarget="travel-notes">
        <BookOpen />
        <span>Journal</span>
      </button>
    </>
  );
}
function TrainProgress({ route, timer }: Ride) {
  const { from, to } = routes[route];
  const arrived = timer.arrived !== undefined;
  const fraction = arrived
    ? 1
    : timer.route === undefined
      ? 0
      : 1 - timer.left / (timer.minutes * 60);
  return (
    <button
      className="trip-status"
      popoverTarget={arrived ? "ticket-book" : "journey"}
      title={arrived ? "View tickets" : "Choose destination and duration"}
    >
      {arrived ? (
        <>
          <Ticket />
          Arrived in {to} · View ticket
        </>
      ) : (
        <>
          {from}
          <span className="track-line">
            <i style={{ width: fraction * 100 + "%" }} />
          </span>
          {to}
        </>
      )}
    </button>
  );
}

function Heading({ id, title }: { id: string; title: string }) {
  return (
    <div className="panel-title">
      <strong>{title}</strong>
      <button
        aria-label={"Close " + title}
        popoverTarget={id}
        popoverTargetAction="hide"
      >
        <X />
      </button>
    </div>
  );
}

function Journey({ timer, route, setRoute, resume, shade, setShade }: Ride) {
  const locked = timer.route !== undefined || timer.rest;
  const active = timer.started && !timer.rest;
  const here = routes[route];
  return (
    <>
      <div
        id="journey"
        role="dialog"
        aria-label="Plan journey"
        popover="auto"
        className="panel travel"
      >
        <Heading id="journey" title={locked ? "Your journey" : "Where to?"} />
        {routes.map(({ from, to, number, line }, i) => (
          <button
            key={to}
            className="route-option"
            aria-pressed={route === i}
            disabled={locked}
            onClick={() => {
              if (timer.arrived !== undefined) timer.reset();
              setRoute(i);
            }}
          >
            <span className="line-number">{number}</span>
            <div>
              {from}
              <ArrowRight />
              {to}
              <small>{line}</small>
            </div>
            <span className="route-mark" aria-hidden="true" />
          </button>
        ))}
        <label>
          <span>
            <Blinds /> Window blind
          </span>
          <select value={shade} onChange={(e) => setShade(+e.target.value)}>
            <option value="0">Open</option>
            <option value="1">Halfway</option>
            <option value="2">Closed</option>
          </select>
        </label>
        {timer.rest ? (
          <small>
            On break · Your next journey is available after the break.
          </small>
        ) : (
          <>
            <label>
              {active ? "Time left" : "Focus duration"}
              {active ? (
                <b>{timer.label}</b>
              ) : (
                <output>{timer.minutes} min</output>
              )}
            </label>
            {!active && (
              <input
                type="range"
                aria-label="Journey minutes"
                min="1"
                max="120"
                value={timer.minutes}
                onChange={(e) => timer.changeMinutes(+e.target.value)}
              />
            )}
            <button
              className="master"
              popoverTarget="journey"
              popoverTargetAction="hide"
              onClick={() => {
                if (timer.running && timer.route === undefined)
                  timer.joinTrain();
                else timer.toggle();
                if (timer.route === undefined) setShade(0);
                if (!timer.running || timer.route === undefined) resume();
              }}
            >
              {!active
                ? "Depart for " + here.to
                : timer.route === undefined && timer.running
                  ? "Join current focus session"
                  : timer.running
                    ? "Pause journey"
                    : "Resume journey"}
            </button>
            {active && (
              <button className="cancel-trip" onClick={timer.reset}>
                Reset focus session
              </button>
            )}
          </>
        )}
        <button className="ticket-link" popoverTarget="ticket-book">
          <Ticket />
          My tickets · {timer.tickets.length}
        </button>
      </div>
      <div
        className="panel travel"
        id="ticket-book"
        role="dialog"
        aria-label="Tickets"
        popover="auto"
      >
        <Heading id="ticket-book" title="Tickets" />
        {!timer.tickets.length && (
          <p>
            Finish a focus session aboard Midnight Train to collect your first
            ticket.
          </p>
        )}
        {timer.tickets.map((t) => {
          const trip = routes[t.route];
          return (
            <article key={t.end} className="rail-ticket">
              <div>
                Midnight Train · {trip.number}
                <span>{t.minutes} min</span>
              </div>
              <strong>
                {trip.from} → {trip.to}
              </strong>
              <time>
                {new Date(t.end).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
            </article>
          );
        })}
        <button className="master" popoverTarget="journey">
          Plan a journey
        </button>
      </div>
      <div
        className="panel travel"
        id="travel-notes"
        role="dialog"
        aria-label="Travel journal"
        popover="auto"
      >
        <Heading id="travel-notes" title="Travel journal" />
        <textarea
          aria-label="Travel notes"
          rows={9}
          placeholder="What’s on your mind?"
          defaultValue={storage("travelNotes") ?? ""}
          onChange={(e) => saveStorage("travelNotes", e.target.value)}
        />
        <small>Saved in this browser.</small>
      </div>
    </>
  );
}

function WindowView(props: TrainProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { timer, route, period, season, rain, snow, paused, sleeping } = props;
  const arrived = timer.arrived !== undefined;
  const stopped =
    paused || arrived || (timer.route !== undefined && !timer.running);
  const current = useRef(props);
  const motion = useRef({ route, time: 0, distance: 0 });
  current.current = props;
  useEffect(() => {
    setRailMotion(!stopped);
    return () => setRailMotion(true);
  }, [stopped]);
  useEffect(() => {
    if (sleeping) return;
    const el = ref.current!,
      c = el.getContext("2d", { alpha: false })!;
    const { paint, dispose } = scenery(current.current);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    // Repainting the sky or changing seasons should keep the same view.
    if (motion.current.route !== route)
      motion.current = { route, time: 0, distance: 0 };
    const position = motion.current;
    let last = 0,
      previous = "";
    function resize() {
      const ratio = Math.min(1.5, devicePixelRatio, 1900 / el.clientWidth);
      el.width = Math.max(1, Math.ceil(el.clientWidth * ratio));
      el.height = Math.max(1, Math.ceil(el.clientHeight * ratio));
      previous = "";
    }
    const observer = new ResizeObserver(resize);
    resize();
    observer.observe(el);
    const due = frameLimiter();
    function draw(now: number) {
      const view = current.current;
      if (!due(now, view.fps || 30)) return;
      const { timer } = view;
      const fixed = reduce.matches || view.paused;
      const rest = timer.arrived !== undefined;
      const hold = timer.route !== undefined && !timer.running;
      const key = [rest, view.lamp, view.shade, hold, view.paused].join();
      if ((fixed || ((rest || hold) && !rain && !snow)) && previous === key)
        return;
      previous = key;
      const dt = fixed ? 0 : Math.min(0.08, (now - last) / 1000) * view.speed;
      last = now;
      position.time += dt;
      const seconds = rest
        ? 0
        : timer.route === undefined
          ? Infinity
          : timer.running
            ? Math.max(0, (timer.end - Date.now()) / 1000)
            : timer.left;
      if (!hold) position.distance += dt * Math.min(1, seconds / 8);
      paint(c, { ...view, seconds }, position.time, position.distance);
    }
    const stop = visibleFrames(draw);
    return () => {
      stop();
      observer.disconnect();
      dispose();
      el.width = el.height = 0;
    };
  }, [route, period, season, rain, snow, sleeping]);
  return <canvas ref={ref} aria-hidden="true" />;
}

export function Train(props: TrainProps) {
  const { onReady, lamp, switchLamp, shade, setShade, notify, paused } = props;
  const [coffee, refill] = useState(0);
  useEffect(() => {
    onReady();
  }, [onReady]);
  return (
    <>
      <section
        className="scene active compartment"
        aria-label="Midnight Train"
        data-lamp={lamp}
        data-still={paused}
      >
        <div className="carriage">
          <div className="train-wall" aria-hidden="true">
            <div className="curtain" />
            <div className="curtain right" />
            <div className="rail-grip" />
          </div>
          <button
            className="train-window"
            aria-label="Adjust window blind"
            title="Adjust window blind"
            onClick={() => setShade((shade + 1) % 3)}
          >
            <WindowView {...props} />
            <span className="glass-reflection" />
            <span
              className="roller"
              style={{ height: [0, 48, 99][shade] + "%" }}
            />
          </button>
          <TrainProgress {...props} />
          <div className="train-desk" aria-hidden="true" />
          <button
            className="reading-light"
            aria-label="Reading lamp"
            title="Reading lamp"
            aria-pressed={lamp}
            onClick={switchLamp}
          >
            <span />
          </button>
          <button
            className="train-coffee"
            aria-label="Refill coffee"
            title="Refill coffee"
            onClick={() => {
              refill((n) => n + 1);
              notify("Fresh coffee");
            }}
          >
            <img src="/train/coffee.webp" alt="" draggable={false} />
            <span key={coffee} className={coffee ? "steam fresh" : "steam"}>
              <i />
              <i />
              <i />
            </span>
          </button>
          <button
            className="train-book"
            aria-label="Open travel journal"
            title="Travel journal"
            popoverTarget="travel-notes"
          >
            <img src="/train/journal.webp" alt="" draggable={false} />
          </button>
          <button
            className="train-books"
            aria-label="Collected tickets"
            title="Collected tickets"
            popoverTarget="ticket-book"
          >
            <img src="/train/books.webp" alt="" draggable={false} />
          </button>
        </div>
      </section>
      <Journey {...props} />
    </>
  );
}
