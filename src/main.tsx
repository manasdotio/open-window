import SceneLayer from "./LivingRoom";
import { Logo } from "./Logo";
import { useEffect, useRef, useState } from "react";
import { buildGarden, type GardenSession } from "./garden";
import { createRoot } from "react-dom/client";
import {
  Fish,
  Leaf,
  Eraser,
  PenTool,
  Wind,
  Undo2,
  HandPlatter,
  Armchair,
  Waves,
  Trees,
  LampWallUp,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Sun,
  Moon,
  Sunset,
  Crosshair,
  Move,
  LampDesk,
  Disc3,
  CloudRain,
  SlidersHorizontal,
  X,
  Timer,
  Play,
  Pause,
  Eye,
  EyeOff,
  RotateCcw,
  Sunrise,
} from "lucide-react";
import { ambience, mute } from "./audio";
import { maxKoi } from "./koi";

const duration = 25 * 60;
const storage = (key: string) => {
  try {
    return (
      localStorage.getItem(`openwindow.${key}`) ??
      localStorage.getItem(`stillroom.${key}`)
    );
  } catch {
    return null;
  }
};
const saveStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(`openwindow.${key}`, value);
  } catch {}
};
type TimerState = { end: number; left: number };
function loadTimer(): TimerState {
  try {
    const t = JSON.parse(storage("timer") || "null");
    if (
      t &&
      Number.isFinite(t.end) &&
      t.end >= 0 &&
      Number.isFinite(t.left) &&
      t.left >= 0 &&
      t.left <= duration
    )
      return t;
  } catch {}
  return { end: 0, left: duration };
}
const format = (n: number) =>
  Math.floor(n / 60)
    .toString()
    .padStart(2, "0") +
  ":" +
  (n % 60).toString().padStart(2, "0");
const cabinObjects = [
  { key: "rain", label: "Window rain", icon: CloudRain },
  { key: "lamp", label: "Desk lamp", icon: LampDesk },
  { key: "vinyl", label: "Record player", icon: Disc3 },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const riverObjects = [
  { key: "rain", label: "River rain", icon: CloudRain },
  { key: "lanterns", label: "Bridge lanterns", icon: LampWallUp },
  { key: "stream", label: "River sound", icon: Waves },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const pondObjects = [
  { key: "feed", label: "Feed koi", icon: HandPlatter },
  { key: "rain", label: "Pond rain", icon: CloudRain },
  { key: "stream", label: "Pond sound", icon: Waves },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const gardenObjects = [
  { key: "rake", label: "Rake sand", icon: Waves },
  { key: "stylus", label: "Stylus mode", icon: PenTool },
  { key: "smooth", label: "Smooth sand", icon: Eraser },
  { key: "clear", label: "Clear sand", icon: Wind },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
type Key = (
  | typeof cabinObjects
  | typeof riverObjects
  | typeof pondObjects
  | typeof gardenObjects
)[number]["key"];
type SceneName = "pond" | "cabin" | "river" | "garden";
const periods = [
  "Local time",
  "Morning light",
  "Afternoon light",
  "Golden hour",
  "Cozy night",
];
const names = {
  rake: "Rake",
  stylus: "Stylus",
  smooth: "Smooth",
  clear: "Clear",
  feed: "Feed",
  rain: "Rain",
  lamp: "Lamp",
  vinyl: "Vinyl",
  lanterns: "Lights",
  stream: "River",
};

function usePondPreference(
  name: string,
  initial: number,
  max = initial,
  min = 0,
) {
  const [value, setValue] = useState(() => {
    try {
      const n = Number(storage(name) ?? initial);
      if (Number.isInteger(n) && n >= min && n <= max) return n;
    } catch {}
    return initial;
  });
  return [
    value,
    (n: number) => {
      setValue(n);
      saveStorage(name, String(n));
    },
  ] as const;
}
function App() {
  const [schools, setSchools] = usePondPreference("schools", 3);
  const [population, setPopulation] = usePondPreference(
    "koi",
    window.innerWidth < 550 ? 8 : 12,
    maxKoi,
    1,
  );
  const [banks, setBanks] = usePondPreference("banks", 2, 3);
  const panel = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<SceneName>(() => {
    const value = storage("scene");
    if (value === "river" || value === "cabin" || value === "garden")
      return value;
    return "pond";
  });
  const [visited, setVisited] = useState<SceneName[]>(() => [scene]);
  const pond = scene === "pond",
    river = scene === "river",
    garden = scene === "garden";
  const gardenVisited = visited.includes("garden");
  const gardenHost = useRef<HTMLElement>(null);
  const session = useRef<GardenSession>({ strokes: [] });
  const gardenApi = useRef<ReturnType<typeof buildGarden> | null>(null);
  const [gardenTool, setGardenTool] = useState<"rake" | "stylus" | "smooth">(
    "rake",
  );
  const [teeth, setTeeth] = useState(5);
  const [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    if (!gardenVisited) return;
    const api = buildGarden(gardenHost.current!, session.current, setCanUndo);
    gardenApi.current = api;
    return () => {
      api.dispose();
      gardenApi.current = null;
    };
  }, [gardenVisited]);
  const [paused, setPaused] = useState(false);
  const [lighting, setLighting] = useState(0);
  const [stream, setStream] = useState(false);
  const [lanterns, setLanterns] = useState(true);
  const objects = garden
    ? gardenObjects
    : pond
      ? pondObjects
      : river
        ? riverObjects
        : cabinObjects;
  function changeScene(next: SceneName) {
    if (next === scene) return;
    if (rain) void ambience("rain", false);
    if (stream) void ambience("stream", false);
    setRain(false);
    setStream(false);
    setQuiet(false);
    if (vinyl) toggle("vinyl");
    setScene(next);
    setVisited((prev) => (prev.includes(next) ? prev : [...prev, next]));
    setPaused(false);
    saveStorage("scene", next);
  }
  const [rain, setRain] = useState(false),
    [lamp, setLamp] = useState(true),
    [vinyl, setVinyl] = useState(false);
  const [gardenMuted, setGardenMuted] = useState(
    () => storage("gardenMuted") === "true",
  );
  const [roomMuted, setRoomMuted] = useState(() => storage("muted") !== "false"),
    [hints, setHints] = useState(true),
    [full, setFull] = useState(false);
  const [timer, setTimer] = useState(loadTimer),
    [now, setNow] = useState(Date.now);
  const [notice, setNotice] = useState("");
  const [fallbackFull, setFallbackFull] = useState(false);
  const left = timer.end
    ? Math.max(0, Math.ceil((timer.end - now) / 1000))
    : timer.left;
  const time = new Date(now),
    hour = time.getHours();
  const localPeriod =
    hour < 6 || hour >= 20
      ? "Cozy night"
      : hour < 12
        ? "Morning light"
        : hour < 17
          ? "Afternoon light"
          : "Golden hour";
  const period = pond && lighting ? periods[lighting] : localPeriod;
  const MoodIcon =
    period === "Cozy night"
      ? Moon
      : period === "Morning light"
        ? Sunrise
        : period === "Golden hour"
          ? Sunset
          : Sun;
  const state = {
    rake: gardenTool === "rake",
    stylus: gardenTool === "stylus",
    smooth: gardenTool === "smooth",
    clear: false,
    feed: false,
    rain,
    lamp,
    vinyl,
    stream,
    lanterns,
    timer: !!timer.end,
  };
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    if (quiet) panel.current?.hidePopover();
  }, [quiet]);
  const [pondMuted, setPondMuted] = useState(true);
  const muted = pond ? pondMuted : garden ? gardenMuted : roomMuted;
  useEffect(() => {
    if (!pond) return;
    const shortcut = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (e.key.toLowerCase() === "h") setQuiet((q) => !q);
      if (e.key === "Escape") setQuiet(false);
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [pond]);
  useEffect(() => mute(muted), [muted]);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = window.setInterval(tick, 500);
    const resize = () => setFull(!!document.fullscreenElement);
    document.addEventListener("visibilitychange", tick);
    document.addEventListener("fullscreenchange", resize);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFallbackFull(false);
    };
    window.addEventListener("keydown", escape);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      document.removeEventListener("fullscreenchange", resize);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    saveStorage("timer", JSON.stringify(timer));
  }, [timer]);
  useEffect(() => {
    if (timer.end && !left) {
      setTimer({ end: 0, left: 0 });
      setNotice("Focus session complete. Take a break.");
    }
    document.title =
      (timer.end ? format(left) + " · " : "") + "Open Window";
  }, [left, timer.end]);
  const toggle = (key: Key) => {
    setNotice("");
    if (key === "rake" || key === "stylus" || key === "smooth") {
      if (key === "rake" && gardenTool === "rake")
        setTeeth((n) => (n === 7 ? 3 : n + 2));
      setGardenTool(key);
      return;
    }
    if (key === "clear") {
      gardenApi.current?.clear();
      return;
    }
    if (key === "feed") {
      setPaused(false);
      document.querySelector(".scene.active")?.dispatchEvent(new Event("feed"));
      return;
    }
    if (key === "timer") {
      const at = Date.now();
      setNow(at);
      setTimer(
        timer.end
          ? { end: 0, left: Math.max(0, Math.ceil((timer.end - at) / 1000)) }
          : { end: at + (left || duration) * 1000, left: left || duration },
      );
    } else if (key === "lamp") setLamp(!lamp);
    else if (key === "lanterns") setLanterns(!lanterns);
    else {
      const setter =
        key === "rain" ? setRain : key === "stream" ? setStream : setVinyl;
      const value = !state[key];
      setter(value);
      if (pond && value) setPondMuted(false);
      if (!pond && value && key === "rain") setRoomMuted(false);
      ambience(key, value, scene).catch(() => {
        setter(false);
        setNotice("Audio unavailable. Check your browser’s audio settings.");
      });
    }
  };
  async function fullscreen() {
    if (fallbackFull) {
      setFallbackFull(false);
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else setFallbackFull(true);
    } catch {
      setFallbackFull(true);
    }
  }

  return (
    <main
      className={scene}
      data-quiet={quiet}
      data-sky={pond && banks === 3}
      onClick={quiet ? () => setQuiet(false) : undefined}
    >
      {visited.includes("pond") && (
        <SceneLayer
          kind="pond"
          active={pond}
          onUnavailable={() => {}}
          schools={schools}
          population={population}
          banks={banks}
          paused={paused}
          lanterns={lanterns}
          rain={rain}
          lamp={lamp}
          vinyl={vinyl}
          period={period}
          onToggle={toggle}
        />
      )}
      {visited.includes("cabin") && (
        <SceneLayer
          kind="cabin"
          active={scene === "cabin"}
          onUnavailable={() => {
            changeScene("pond");
            setNotice("3D graphics are unavailable. Showing Koi Pond.");
          }}
          schools={schools}
          population={population}
          banks={banks}
          paused={paused}
          lanterns={lanterns}
          rain={rain}
          lamp={lamp}
          vinyl={vinyl}
          period={period}
          onToggle={toggle}
        >
          {cabinObjects.map(({ key, label }) => (
            <button
              type="button"
              data-pin={key}
              key={key}
              className={
                "pin " +
                (hints ? "shown " : "") +
                (state[key] ? "active" : "")
              }
              aria-label={label}
              aria-pressed={state[key]}
              onClick={() => toggle(key)}
            >
              <span>{label}</span>
            </button>
          ))}
        </SceneLayer>
      )}
      {visited.includes("river") && (
        <SceneLayer
          kind="river"
          active={river}
          onUnavailable={() => {
            changeScene("pond");
            setNotice("3D graphics are unavailable. Showing Koi Pond.");
          }}
          schools={schools}
          population={population}
          banks={banks}
          paused={paused}
          lanterns={lanterns}
          rain={rain}
          lamp={lamp}
          vinyl={vinyl}
          period={period}
          onToggle={toggle}
        >
          {riverObjects
            .filter((obj) => obj.key !== "timer")
            .map(({ key, label }) => (
              <button
                type="button"
                data-pin={key}
                key={key}
                className={
                  "pin " +
                  (hints ? "shown " : "") +
                  (state[key] ? "active" : "")
                }
                aria-label={label}
                aria-pressed={state[key]}
                onClick={() => toggle(key)}
              >
                <span>{label}</span>
              </button>
            ))}
        </SceneLayer>
      )}
      {gardenVisited && (
        <section
          className={`scene scene-garden${garden ? " active" : ""}`}
          data-active={garden}
          inert={!garden || undefined}
          aria-label="Interactive sand garden"
          ref={gardenHost}
          data-tool={gardenTool}
          data-teeth={teeth}
        />
      )}
      <header>
        <div className="brand">
          <Logo size={24} />
          Open Window
        </div>
        <nav className="scenes glass" aria-label="Choose scene">
          <button aria-pressed={pond} onClick={() => changeScene("pond")}>
            <Fish />
            Koi Pond
          </button>
          <button
            aria-pressed={scene === "cabin"}
            onClick={() => changeScene("cabin")}
          >
            <Armchair />
            Cabin
          </button>
          <button aria-pressed={river} onClick={() => changeScene("river")}>
            <Trees />
            River
          </button>
          <button aria-pressed={garden} onClick={() => changeScene("garden")}>
            <Leaf />
            Garden
          </button>
        </nav>
        {pond && (
          <div className="tools glass">
            <button title="Pond settings" popoverTarget="pondSettings">
              <SlidersHorizontal />
            </button>
          </div>
        )}
      </header>
      {pond && (
        <div
          popover="auto"
          id="pondSettings"
          ref={panel}
          aria-label="Pond settings"
        >
          <div>
            <strong>Pond settings</strong>
            <button
              aria-label="Close settings"
              popoverTarget="pondSettings"
              popoverTargetAction="hide"
            >
              <X size={18} />
            </button>
          </div>
          <div>
            Koi
            <span className="population">
              <button
                aria-label="Remove koi"
                disabled={population <= 1}
                onClick={() => setPopulation(population - 1)}
              >
                −
              </button>
              <output aria-label="Koi count">{population}</output>
              <button
                aria-label="Add koi"
                disabled={population >= maxKoi}
                onClick={() => setPopulation(population + 1)}
              >
                +
              </button>
            </span>
          </div>
          <label>
            Shoal
            <select
              aria-label="Small fish schools"
              value={schools}
              onChange={(e) => setSchools(Number(e.target.value))}
            >
              <option value={0}>Off</option>
              <option value={1}>1 school</option>
              <option value={2}>2 schools</option>
              <option value={3}>3 schools</option>
            </select>
          </label>
          <label>
            Lighting
            <select
              aria-label="Pond lighting"
              value={lighting}
              onChange={(e) => setLighting(Number(e.target.value))}
            >
              {periods.map((label, i) => (
                <option value={i} key={label}>
                  {i === 0 ? "Auto (local time)" : label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Show hints
            <input
              type="checkbox"
              checked={hints}
              onChange={(e) => setHints(e.target.checked)}
            />
          </label>
          <button className="hide-ui" onClick={() => setQuiet(true)}>
            <EyeOff size={16} />
            Hide UI <kbd>H</kbd>
          </button>
          <small>Tap the pond or press H to bring controls back.</small>
        </div>
      )}
      <section className="dock">
        {hints && (
          <div className="guide">
            {garden ? (
              gardenTool === "smooth" ? (
                "Drag to smooth the sand · Flick stones to throw"
              ) : gardenTool === "stylus" ? (
                <>
                  <span>Drag for soft rounded grooves · Flick stones to throw</span>
                  <span>Tap for rings · Hold to bloom</span>
                </>
              ) : (
                <>
                  <span>Tap Rake to change width · Flick stones to throw</span>
                  <span>Tap for rings · Hold to bloom</span>
                </>
              )
            ) : pond ? (
              <>
                {paused ? (
                  "Pond paused"
                ) : (
                  <>
                    <span className="mouse">
                      Click a koi to meet it · Drag slowly to lead · Alt-click
                      to feed
                    </span>
                    <span className="touch">
                      Tap a koi · Drag to lead · Hold to feed
                    </span>
                  </>
                )}
              </>
            ) : (
              <>
                <Move size={14} /> Drag to look around ·{" "}
                <span className="mouse">Scroll</span>
                <span className="touch">Pinch</span> to zoom
              </>
            )}
          </div>
        )}
        <div className="dock-row">
          <div className="controls glass">
          {pond && (
            <div className="koi-counter" aria-label={`Koi count: ${population}`}>
                <span className="koi-label">Koi</span>
                <button
                  title="Remove a koi"
                  aria-label="Remove a koi"
                  disabled={population <= 1}
                  onClick={() => setPopulation(population - 1)}
                >
                  −
                </button>
                <output aria-live="polite">{population}</output>
                <button
                  title="Add a koi"
                  aria-label="Add a koi"
                  disabled={population >= maxKoi}
                  onClick={() => setPopulation(population + 1)}
                >
                  +
                </button>
            </div>
          )}
          {objects.map(({ key, label, icon: Icon }) => (
            <button
              className={key}
              key={key}
              aria-label={
                key === "timer"
                  ? timer.end
                    ? "Pause timer"
                    : "Start timer"
                  : label
              }
              onClick={() => {
                toggle(key);
                document
                  .querySelector(".scene.active")
                  ?.dispatchEvent(
                    new CustomEvent("view-object", { detail: key }),
                  );
              }}
              aria-pressed={key === "clear" ? undefined : state[key]}
            >
              <Icon />
              {key === "timer" ? (
                <>
                  {format(left || duration)}
                  {timer.end ? <Pause size={13} /> : <Play size={13} />}
                </>
              ) : key === "rake" ? (
                "Rake ×" + teeth
              ) : pond && key === "stream" ? (
                "Water"
              ) : (
                names[key]
              )}
            </button>
          ))}
          {!timer.end && left !== duration && (
            <button
              aria-label="Reset timer"
              onClick={() => {
                setTimer({ end: 0, left: duration });
                setNotice("");
              }}
            >
              <RotateCcw />
            </button>
          )}
        </div>
        <div className="dock-tools" aria-label="More pond and display controls">
          {pond && (
            <div className="quick-tools glass" aria-label="Pond options">
              <button
                className="quick-setting"
                title="Change pond scene"
                aria-label="Change pond scene"
                onClick={() => setBanks((banks + 1) % 4)}
              >
                <Trees /> <span>{["Spring", "Lotus", "Willow", "Sky"][banks]}</span>
              </button>
            </div>
          )}
          <div className="system-tools glass" aria-label="Display and sound controls">
          <button
            title={
              pond
                ? "Hide UI (H) · Tap pond to restore"
                : hints
                  ? "Hide hints"
                  : "Show hints"
            }
            aria-label={pond ? "Hide UI" : hints ? "Hide hints" : "Show hints"}
            aria-pressed={pond ? undefined : hints}
            onClick={() => (pond ? setQuiet(true) : setHints(!hints))}
          >
            {pond ? <EyeOff /> : hints ? <Eye /> : <EyeOff />}
          </button>
          <button
            title={muted ? "Unmute" : "Mute"}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            aria-pressed={muted}
            onClick={() => {
              const next = !muted;
              if (pond) {
                if (!next && !rain && !stream) toggle("stream");
                else setPondMuted(next);
                return;
              }
              if (garden) setGardenMuted(next);
              else setRoomMuted(next);
              saveStorage(garden ? "gardenMuted" : "muted", String(next));
            }}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          {garden ? (
            <button
              title="Undo garden change"
              aria-label="Undo garden change"
              disabled={!canUndo}
              onClick={() => gardenApi.current?.undo()}
            >
              <Undo2 />
            </button>
          ) : pond ? (
            <button
              title={paused ? "Resume pond" : "Pause pond"}
              aria-label={paused ? "Resume pond" : "Pause pond"}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          ) : (
            <button
              title="Reset view"
              aria-label="Reset view"
              onClick={() =>
                document
                  .querySelector(".scene.active")
                  ?.dispatchEvent(new Event("center"))
              }
            >
              <Crosshair />
            </button>
          )}
          <button
            title={full || fallbackFull ? "Exit full screen" : "Enter full screen"}
            aria-label={full || fallbackFull ? "Exit full screen" : "Enter full screen"}
            aria-pressed={full || fallbackFull}
            onClick={fullscreen}
          >
            {full || fallbackFull ? <Minimize /> : <Maximize />}
          </button>
          </div>
        </div>
        </div>
      </section>
      {garden ? null : pond ? (
        <div className="period">
          <MoodIcon size={16} />
          {period}
          {!lighting ? " · Auto" : ""}
        </div>
      ) : (
        <div className="period">
          <MoodIcon size={16} />
          {period}
        </div>
      )}
      <div role="status" className={notice ? "notice glass" : "sr"}>
        {notice}
      </div>
    </main>
  );
}
function dismissSplash() {
  const splash = document.getElementById("ow-splash");
  if (!splash || splash.classList.contains("ow-leaving")) return;
  splash.classList.add("ow-leaving");
  const remove = () => splash.remove();
  splash.addEventListener("transitionend", remove, { once: true });
  window.setTimeout(remove, 850);
}
createRoot(document.getElementById("root")!).render(<App />);
const bootAt = performance.now();
const minDisplay = matchMedia("(prefers-reduced-motion: reduce)").matches
  ? 0
  : 680;
requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const wait = Math.max(0, minDisplay - (performance.now() - bootAt));
    window.setTimeout(dismissSplash, wait);
  });
});
