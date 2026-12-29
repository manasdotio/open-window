import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
  X,
  Timer,
  Monitor,
} from "lucide-react";
import { Logo } from "./Logo";
import { Cabin, Koi, Lotus, Railcar } from "./Illustration";
import { NewTabPreference } from "./NewTabPreference";
import { useFrameRate } from "./FrameRateSetting";
import { saveStorage, scenes, storage } from "./preferences";
import { useTimer } from "./useTimer";

const places = [
  ["pond", Koi],
  ["cabin", Cabin],
  ["train", Railcar],
  ["garden", Lotus],
] as const;
const clock = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const date = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
});

function Clock({ enter }: { enter: () => void }) {
  const [notice, notify] = useState("");
  const timer = useTimer(notify);
  const frameRate = useFrameRate();
  const action = timer.running ? "Pause" : timer.started ? "Resume" : "Start";
  const phase = timer.rest ? "Break" : "Focus";
  return (
    <main>
      <header>
        <div className="brand">
          <Logo /> Open Window
        </div>
        <button aria-label="New tab settings" popoverTarget="options">
          <Settings />
        </button>
        <section id="options" popover="auto" aria-label="New tab settings">
          <div className="options-heading">
            <h2>New tab settings</h2>
            <button
              aria-label="Close settings"
              popoverTarget="options"
              popoverTargetAction="hide"
            >
              <X />
            </button>
          </div>
          <h3>
            <Monitor /> Display
          </h3>
          <div className="settings-group">
            <NewTabPreference />
            <small>Leave off to start with the clock and save power.</small>
            {frameRate.setting}
          </div>
          <h3>
            <Timer /> Focus
          </h3>
          <div className="settings-group">
            <label>
              Focus minutes
              <input
                key={timer.minutes}
                type="number"
                min="1"
                max="120"
                disabled={timer.started}
                defaultValue={timer.minutes}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={({ currentTarget: input }) => {
                  if (input.value && input.validity.valid)
                    timer.changeMinutes(input.valueAsNumber);
                  else input.value = String(timer.minutes);
                }}
              />
            </label>
            <label>
              Completion chime
              <input
                type="checkbox"
                checked={timer.chime}
                onChange={timer.toggleChime}
              />
            </label>
          </div>
        </section>
      </header>
      <section className="center" aria-label="Clock and focus timer">
        <div>{date.format(timer.now)}</div>
        <time>{clock.format(timer.now)}</time>
        <div className="timer">
          <button
            aria-label={action + " " + phase.toLowerCase() + " timer"}
            onClick={() => {
              notify("");
              timer.toggle();
            }}
          >
            {timer.running ? <Pause /> : <Play />}
            {phase} <strong>{timer.label}</strong>
          </button>
          {!timer.running && timer.started && (
            <button aria-label="Reset timer" onClick={timer.reset}>
              <RotateCcw />
            </button>
          )}
        </div>
        <div role="status">{notice}</div>
      </section>
      <nav aria-label="Open an interactive scene">
        {places.map(([id, Icon]) => (
          <button
            key={id}
            onClick={() => {
              saveStorage("scene", id);
              enter();
            }}
          >
            <Icon />
            {scenes[id]}
          </button>
        ))}
      </nav>
    </main>
  );
}

function NewTab() {
  const [live, setLive] = useState(() => storage("liveTab") === "true");
  const room = useRef<HTMLIFrameElement>(null);
  const enteredFromClock = useRef(false);

  useEffect(() => {
    const frame = room.current;
    if (!frame) return;
    const returnToClock = () => setLive(false);
    frame.addEventListener("openwindow:clock", returnToClock);
    return () => frame.removeEventListener("openwindow:clock", returnToClock);
  }, [live]);

  // Keep Chrome's override document in place so the omnibox stays empty.
  // Removing the frame also releases the scene's renderer and audio.
  return live ? (
    <iframe
      ref={room}
      className="room"
      title="Open Window interactive scenes"
      src="index.html"
      onLoad={() => {
        if (enteredFromClock.current) room.current?.focus();
      }}
      allowFullScreen
    />
  ) : (
    <Clock
      enter={() => {
        enteredFromClock.current = true;
        setLive(true);
      }}
    />
  );
}

createRoot(document.getElementById("root")!).render(<NewTab />);
