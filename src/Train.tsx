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
  const { timer, route, period, season, rain, paused, sleeping } = props;
  const wetSky = period !== "Cozy night" && rain;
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
    let last = 0,
      previous = "";
    const { paint, dispose } = scenery(current.current, () => {
      // A newly decoded night view needs one frame even when motion is paused.
      previous = "";
    });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    // Repainting the sky or changing seasons should keep the same view.
    if (motion.current.route !== route)
      motion.current = { route, time: 0, distance: 0 };
    const position = motion.current;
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
      const { timer, rain, snow } = view;
      const fixed = reduce.matches || view.paused;
      const rest = timer.arrived !== undefined;
      const hold = timer.route !== undefined && !timer.running;
      const key = [
        rest,
        view.lamp,
        view.shade,
        hold,
        view.paused,
        rain,
        snow,
      ].join();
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
  }, [route, period, season, wetSky, sleeping]);
  return <canvas ref={ref} aria-hidden="true" />;
}

// The rubber seals are curved, and the far edge of each pane recedes.
// Paths use local pixels measured inside the glass, scaled to the button.
function WindowMasks() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: "absolute" }}
    >
      <defs>
        <clipPath id="seat-wide" clipPathUnits="objectBoundingBox">
          <path
            transform={`scale(${1 / 1132} ${1 / 455})`}
            d="M66 0 L1079 49 Q1135 52 1132 118 L1117 352 Q1114 399 1065 403 L96 455 Q18 458 15 396 L0 68 Q-2 0 66 0Z"
          />
        </clipPath>
        <clipPath id="seat-square" clipPathUnits="objectBoundingBox">
          <path
            transform={`scale(${1 / 858} ${1 / 600})`}
            d="M63 0 L807 70 Q861 77 858 154 L842 457 Q839 515 786 523 L106 600 Q26 606 21 525 L0 85 Q-2 0 63 0Z"
          />
        </clipPath>
        <clipPath id="seat-tall" clipPathUnits="objectBoundingBox">
          <path
            transform={`scale(${1 / 715} ${1 / 632})`}
            d="M54 0 L662 95 Q719 102 715 189 L704 475 Q701 546 655 553 L67 632 Q6 639 6 567 L0 68 Q0 0 54 0Z"
          />
        </clipPath>
      </defs>
    </svg>
  );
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
        data-shade={shade}
        data-still={paused}
      >
        <WindowMasks />
        <div className="carriage">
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
              style={{ height: [0, 48, 100][shade] + "%" }}
            />
          </button>
          <button
            className="reading-light"
            aria-label="Reading lamp"
            title="Reading lamp"
            aria-pressed={lamp}
            onClick={switchLamp}
          />
          <button
            className="train-coffee"
            aria-label="Refill coffee"
            title="Refill coffee"
            onClick={() => {
              refill((n) => n + 1);
              notify("Fresh coffee");
            }}
          >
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
          />
          <button
            className="train-tickets"
            aria-label="Collected tickets"
            title="Collected tickets"
            popoverTarget="ticket-book"
          />
        </div>
        <TrainProgress {...props} />
      </section>
      <Journey {...props} />
    </>
  );
}
