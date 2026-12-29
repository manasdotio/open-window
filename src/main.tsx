import SceneLayer from "./LivingRoom";
import { SceneMenu, tips, actions } from "./SceneMenu";
import { CanvasWorld, isNew, Atmosphere, Tree } from "./CanvasWorld";
import { Weather, useWeather } from "./Weather";
import { Focus, ClockFace } from "./Focus";
import { type Shortcut } from "./useHud";
import { Logo } from "./Logo";
import { Train, TrainControls } from "./Train";
import { routes } from "./journey";
import {
  Koi,
  Feed,
  Rain,
  Water,
  Lotus,
  Lamp,
  RecordDisc,
  Lantern,
  Rake,
  AddStone,
  Stylus,
  Smooth,
  Breeze,
} from "./Illustration";
import { useEffect, useRef, useState } from "react";
import type { buildGarden, GardenSession } from "./garden";
import { createRoot } from "react-dom/client";
import {
  Droplets,
  CloudFog,
  Flame,
  Plus,
  Stars,
  ChevronRight,
  Sprout,
  Eraser,
  Undo2,
  Settings,
  Minus,
  ChevronUp,
  Waves,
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
  CloudRain,
  SlidersHorizontal,
  Bookmark,
  Keyboard,
  Monitor,
  PanelsTopLeft,
  X,
  Timer,
  Play,
  Pause,
  AudioLines,
  Check,
  EyeOff,
  RotateCcw,
  Sunrise,
} from "lucide-react";
import { Mixer, useMixer } from "./Mixer";
import { CabinPanel, Turntable, useCabin } from "./Cabin";
import { Spaces, type Space } from "./Spaces";
import { useHud } from "./useHud";
import { InstallButton } from "./InstallButton";
import { NewTabPreference } from "./NewTabPreference";
import { nativeRate } from "./frameRate";
import { useFrameRate } from "./FrameRateSetting";
import { useSceneSleep } from "./useSceneSleep";
import { useTimer } from "./useTimer";
import {
  isVisibleScene,
  readJSON,
  seasons,
  storage,
  saveStorage,
  readNumber,
  banksList,
  periods,
  type SceneName,
} from "./preferences";
import { maxKoi, spawnKoi } from "./koi";

const actionIcons: Record<string, typeof Droplets> = {
  fog: CloudFog,
  storm: CloudRain,
  add: Plus,
  heat: Flame,
  guide: Stars,
  next: ChevronRight,
  reset: RotateCcw,
  wave: Waves,
  erase: Eraser,
  seed: Sprout,
  water: Droplets,
};
const koiList = spawnKoi(1, 1, 1, maxKoi).map((k) => k.name);
const cabinObjects = [
  { key: "rain", label: "Window rain", icon: Rain },
  { key: "lamp", label: "Desk lamp", icon: Lamp },
  { key: "vinyl", label: "Record player", icon: RecordDisc },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const riverObjects = [
  { key: "rain", label: "River rain", icon: Rain },
  { key: "lanterns", label: "Bridge lanterns", icon: Lantern },
  { key: "stream", label: "River sound", icon: Water },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const pondObjects = [
  { key: "feed", label: "Feed koi", icon: Feed },
  { key: "rain", label: "Pond rain", icon: Rain },
  { key: "stream", label: "Pond sound", icon: Water },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
const gardenObjects = [
  { key: "rake", label: "Rake sand", icon: Rake },
  { key: "stylus", label: "Stylus mode", icon: Stylus },
  { key: "smooth", label: "Smooth sand", icon: Smooth },
  { key: "stone", label: "Add stone", icon: AddStone },
  { key: "clear", label: "Clear sand", icon: Breeze },
  { key: "timer", label: "Focus timer", icon: Timer },
] as const;
type Key = (
  | typeof cabinObjects
  | typeof riverObjects
  | typeof pondObjects
  | typeof gardenObjects
)[number]["key"];

const names = {
  rake: "Rake",
  stylus: "Stylus",
  smooth: "Smooth",
  stone: "Add stone",
  clear: "Clear",
  feed: "Feed",
  rain: "Rain",
  lamp: "Lamp",
  vinyl: "Vinyl",
  lanterns: "Lights",
  stream: "River",
};

function usePreference(name: string, initial: number, max = initial, min = 0) {
  const [value, setValue] = useState(() => readNumber(name, initial, min, max));
  return [
    value,
    (n: number) => {
      setValue(n);
      saveStorage(name, String(n));
    },
  ] as const;
}
function App() {
  const [schools, setSchools] = usePreference("schools", 3);
  const [population, setPopulation] = usePreference(
    "koi",
    window.innerWidth < 550 ? 8 : 12,
    maxKoi,
    1,
  );
  const [banks, setBanks] = usePreference("banks", 1, 3);
  const [tab, setTab] = useState<"settings" | "spaces" | "focus">();
  const [scene, setScene] = useState<SceneName>(() => {
    const value = storage("scene");
    if (isVisibleScene(value)) return value;
    if (value === "river" || value === "greenhouse") return "train";
    return "pond";
  });
  const extra = isNew(scene);
  const train = scene === "train";
  const [route, setRoute] = usePreference("route", 0, routes.length - 1);
  const [shade, setShade] = usePreference("trainShade", 0, 2);
  const dismissing = useRef(false);
  const [speed, setSpeed] = usePreference("speed", 100, 175, 25);
  const frameRate = useFrameRate();
  const [clarity, setClarity] = usePreference("clarity", 85, 100, 0);
  const [seasonChoice, setSeason] = usePreference("season", 0, 4);
  const [tree, setTree] = usePreference("tree", 3, 3);
  const [sand, setSand] = usePreference("sand", 0, 2);
  const [aliases, setAliases] = useState(() =>
    readJSON<Record<string, string>>("koiNames", {}),
  );
  const [selectedName, selectName] = useState("Hana");
  const [rename, setRename] = useState("");
  useEffect(() => {
    function pick(e: Event) {
      selectName((e as CustomEvent<string>).detail);
      setRename("");
    }
    window.addEventListener("pick-koi", pick);
    return () => window.removeEventListener("pick-koi", pick);
  }, []);
  const weather = useWeather();
  const sleeping = useSceneSleep();
  const pond = scene === "pond",
    river = scene === "river",
    garden = scene === "garden";
  const showGarden = garden && !sleeping;
  const gardenHost = useRef<HTMLElement>(null);
  const session = useRef<GardenSession>({ strokes: [] });
  const gardenApi = useRef<ReturnType<typeof buildGarden> | null>(null);
  const [gardenTool, setGardenTool] = useState<"rake" | "stylus" | "smooth">(
    "rake",
  );
  const [teeth, setTeeth] = useState(5);
  const [canUndo, setCanUndo] = useState(false);
  useEffect(() => {
    if (!showGarden) return;
    let disposed = false;
    void import("./garden")
      .then(({ buildGarden }) => {
        if (disposed) return;
        gardenApi.current = buildGarden(
          gardenHost.current!,
          session.current,
          setCanUndo,
          sand,
        );
        dismissSplash();
      })
      .catch(() => {
        if (disposed) return;
        dismissSplash();
        setNotice("Unable to load Garden. Try reloading the page.");
      });
    return () => {
      disposed = true;
      gardenApi.current?.dispose();
      gardenApi.current = null;
    };
  }, [showGarden, sand]);
  const [paused, setPaused] = useState(false);
  const [lighting, setLighting] = usePreference("lighting", 0, 4);
  const [trainLight, setTrainLight] = usePreference("trainLight", 4, 4);
  const [notice, setNotice] = useState("");
  const audio = useMixer(scene, setNotice);
  const cabin = useCabin(
    scene === "cabin",
    audio,
    setNotice,
    !weather.data
      ? undefined
      : weather.snow
        ? "snow"
        : weather.rain
          ? "rain"
          : "clear",
  );
  const { muted, mix } = audio;
  const rain = weather.data ? weather.rain : !!mix.rain,
    stream = !!mix.stream,
    vinyl = !!mix.vinyl;
  const timer = useTimer(setNotice, train ? route : undefined);
  const {
    clock,
    setClock,
    keys,
    bind,
    quiet,
    setQuiet,
    idle,
    hints,
    auto,
    toggleAuto,
    toggleHints,
  } = useHud();
  const [lamp, setLamp] = useState(true);
  const [readingLight, setReadingLight] = usePreference("trainLamp", 1, 1);
  const [full, setFull] = useState(false);
  const [lanterns, setLanterns] = useState(true);
  const southern = (weather.place?.latitude ?? 0) < 0;
  const season = seasonChoice
    ? seasonChoice - 1
    : Math.floor(
        ((new Date(timer.now).getMonth() + (southern ? 4 : 10)) % 12) / 3,
      );
  const climate = {
    speed: speed / 100,
    fps: frameRate.fps,
    season,
    clarity: clarity / 100,
    growth: timer.growth,
    tree: !!(tree & 1),
    aliases,
    snow: weather.snow,
    live: !!weather.data,
  };
  const objects =
    extra || train
      ? [pondObjects[3]]
      : garden
        ? gardenObjects
        : pond
          ? pondObjects
          : river
            ? riverObjects
            : cabinObjects;
  function changeScene(next: SceneName, preset?: Space) {
    if (!isVisibleScene(next) || (next === scene && !preset)) return;
    document
      .querySelectorAll<HTMLElement>(".panel:popover-open")
      .forEach((panel) => panel.hidePopover());
    setNotice("");
    audio.switchMix(next, preset?.mix, preset?.muted);
    if (next === "cabin")
      cabin.setOverride(
        preset
          ? (preset.cabinWeather ?? (preset.mix.rain ? "rain" : "clear"))
          : undefined,
      );
    if (preset) {
      if (next === "train") setTrainLight(preset.lighting);
      else setLighting(preset.lighting);
      if (preset.season !== undefined) setSeason(preset.season);
      if (preset.speed !== undefined) setSpeed(preset.speed);
      if (preset.sand !== undefined) setSand(preset.sand);
      if (preset.clarity !== undefined) setClarity(preset.clarity);
      if (next === "train") setReadingLight(Number(preset.lamp));
      else setLamp(preset.lamp);
      setLanterns(preset.lanterns);
      if (next === "pond") {
        setPopulation(preset.population);
        setSchools(preset.schools);
        setBanks(preset.banks);
      }
    }
    setQuiet(false);
    setScene(next);
    setPaused(false);
    saveStorage("scene", next);
  }
  const hour = weather.data?.hour ?? new Date(timer.now).getHours();
  const localPeriod =
    hour < 6 || hour >= 20
      ? "Cozy night"
      : hour < 12
        ? "Morning light"
        : hour < 17
          ? "Afternoon light"
          : "Golden hour";
  const lightChoice = train ? trainLight : lighting;
  const period = lightChoice
    ? periods[lightChoice]
    : weather.data
      ? weather.data.day
        ? localPeriod === "Cozy night"
          ? "Afternoon light"
          : localPeriod
        : "Cozy night"
      : localPeriod;
  const env = { ...climate, scene, period, rain, paused, notify: setNotice };
  const ride = {
    route: timer.route ?? timer.arrived ?? route,
    setRoute,
    timer,
    shade,
    setShade,
    lamp: !!readingLight,
    switchLamp: () => setReadingLight(readingLight ? 0 : 1),
    toggleRain: () => audio.toggle("rain"),
    rain: rain || !!mix.rain,
    rainSound: !!mix.rain,
    liveRain: !!weather.data && weather.rain,
    resume: () => setPaused(false),
  };
  const koiNames = pond ? koiList.slice(0, population) : [];
  const editing = koiNames.includes(selectedName) ? selectedName : koiNames[0];
  const MoodIcon =
    scene === "stars" || period === "Cozy night"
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
    rain: scene === "cabin" ? cabin.sky === "rain" : !!mix.rain,
    lamp,
    vinyl: vinyl || cabin.spinning,
    stream,
    lanterns,
    timer: timer.running,
  };
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    const resize = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", resize);
    return () => {
      document.removeEventListener("fullscreenchange", resize);
    };
  }, []);
  const toggle = (key: Key) => {
    setNotice("");
    if (key === "rake" || key === "stylus" || key === "smooth") {
      if (key === "rake" && gardenTool === "rake")
        setTeeth((n) => (n === 7 ? 3 : n + 2));
      setGardenTool(key);
      return;
    }
    if (key === "stone") {
      if (gardenApi.current?.addStone() === false)
        setNotice("No open sand left. Move a stone or undo to make room.");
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
      if (train && !timer.running) setPaused(false);
      timer.toggle();
    } else if (scene === "cabin" && key === "rain") cabin.toggleRain();
    else if (key === "vinyl") cabin.show("Vinyl");
    else if (key === "lamp") setLamp(!lamp);
    else if (key === "lanterns") setLanterns(!lanterns);
    else audio.toggle(key);
  };
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen)
        await document.documentElement.requestFullscreen();
      else
        setNotice(
          "Full screen isn’t available in this browser. Use Hide UI to hide the controls.",
        );
    } catch {
      setNotice(
        "Full screen isn’t available in this browser. Use Hide UI to hide the controls.",
      );
    }
  }

  return (
    <main
      className={scene}
      data-quiet={quiet || clock}
      data-season={season}
      data-weather={weather.data ? weather.label : undefined}
      data-idle={idle}
      data-period={period}
      data-sky={pond && banks === 3}
      onPointerDownCapture={(event) => {
        // A gesture that restores the HUD or closes a panel shouldn't affect the scene.
        const inTrain =
          event.target instanceof Element &&
          event.target.closest(".compartment");
        const inScene = inTrain || event.target instanceof HTMLCanvasElement;
        const dismiss =
          quiet || (inScene && !!document.querySelector(".panel:popover-open"));
        dismissing.current = !!inTrain && dismiss;
        if (dismiss) {
          event.stopPropagation();
          setQuiet(false);
        }
      }}
      onClickCapture={(event) => {
        if (dismissing.current && event.detail) event.stopPropagation();
      }}
    >
      {pond && (
        <SceneLayer
          kind="pond"
          onReady={dismissSplash}
          sleeping={sleeping}
          onUnavailable={() => {
            dismissSplash();
            setNotice("Unable to load Koi Pond. Try reloading the page.");
          }}
          climate={climate}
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
      {scene === "cabin" && <CabinPanel cabin={cabin} audio={audio} />}
      {scene === "cabin" && (
        <SceneLayer
          kind="cabin"
          cabin={cabin.objects}
          onReady={dismissSplash}
          sleeping={sleeping}
          onUnavailable={() => {
            changeScene("pond");
            setNotice("3D graphics are unavailable. Showing Koi Pond.");
          }}
          climate={climate}
          schools={schools}
          population={population}
          banks={banks}
          paused={paused}
          lanterns={lanterns}
          rain={cabin.sky === "rain"}
          lamp={lamp}
          vinyl={vinyl || cabin.spinning}
          period={period}
          onToggle={toggle}
        >
          <Turntable cabin={cabin} />
          {cabinObjects.map(({ key, label }) => (
            <button
              type="button"
              data-pin={key}
              key={key}
              className={
                "pin " + (hints ? "shown " : "") + (state[key] ? "active" : "")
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
      {river && (
        <SceneLayer
          kind="river"
          onReady={dismissSplash}
          sleeping={sleeping}
          onUnavailable={() => {
            changeScene("pond");
            setNotice("3D graphics are unavailable. Showing Koi Pond.");
          }}
          climate={climate}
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
      {showGarden && (
        <section
          className="scene scene-garden active"
          data-active="true"
          aria-label="Interactive sand garden"
          ref={gardenHost}
          data-tool={gardenTool}
          data-fps={frameRate.fps}
          data-teeth={teeth}
        />
      )}
      {extra && !sleeping && <CanvasWorld key={scene} {...env} />}
      {train && (
        <Train {...env} {...ride} sleeping={sleeping} onReady={dismissSplash} />
      )}
      {!sleeping && !pond && !train && <Atmosphere {...env} />}
      {showGarden && !!(tree & 2) && (
        <Tree growth={timer.growth} season={season} />
      )}
      {clock && <ClockFace now={timer.now} close={() => setClock(false)} />}
      <header>
        <div className="brand">
          <Logo />
          Open Window
        </div>
        <SceneMenu scene={scene} select={changeScene} />
        <div className="tools">
          <div
            className="surface sound-tools"
            role="group"
            aria-label="Sound controls"
          >
            <button
              data-shortcut="sound"
              title={muted ? "Unmute ambience" : "Mute ambience"}
              aria-label={
                cabin.record
                  ? muted
                    ? "Unmute ambience"
                    : "Mute ambience"
                  : muted
                    ? "Unmute sound"
                    : "Mute sound"
              }
              onClick={() => audio.toggleMute(cabin.sky === "rain")}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button
              title="Sound mixer"
              aria-label="Sound mixer"
              popoverTarget="mixer"
            >
              <AudioLines />
            </button>
          </div>
          <button
            className="surface"
            title="Settings"
            aria-label="Settings"
            popoverTarget="settings"
            onClick={() => setTab("settings")}
          >
            <Settings />
          </button>
        </div>
      </header>
      <div
        popover="auto"
        id="settings"
        className="panel"
        role="dialog"
        aria-label="Settings"
      >
        <div className="settings-heading">
          <div className="panel-title">
            <strong>Settings</strong>
            <button
              aria-label="Close settings"
              popoverTarget="settings"
              popoverTargetAction="hide"
            >
              <X />
            </button>
          </div>
          <div className="tabs" role="group" aria-label="Settings sections">
            <button
              aria-pressed={tab === "settings"}
              onClick={() => setTab("settings")}
            >
              <SlidersHorizontal />
              General
            </button>
            <button
              aria-pressed={tab === "focus"}
              onClick={() => setTab("focus")}
            >
              <Timer />
              Focus
            </button>
            <button
              aria-pressed={tab === "spaces"}
              onClick={() => setTab("spaces")}
            >
              <Bookmark />
              Spaces
            </button>
          </div>
        </div>
        <div className="settings-body" key={tab}>
          {!tab ? null : tab === "focus" ? (
            <Focus
              timer={timer}
              season={season}
              tree={tree}
              setTree={setTree}
              clock={() => {
                document.getElementById("settings")?.hidePopover();
                setClock(true);
              }}
            />
          ) : tab === "spaces" ? (
            <Spaces
              current={{
                scene,
                cabinWeather: scene === "cabin" ? cabin.sky : undefined,
                season: seasonChoice,
                speed,
                clarity,
                sand,
                banks,
                lighting: lightChoice,
                schools,
                population,
                lamp: train ? !!readingLight : lamp,
                lanterns,
                mix,
                muted,
              }}
              apply={(space) => changeScene(space.scene, space)}
            />
          ) : (
            <>
              {pond && (
                <>
                  <h3>
                    <Koi /> Koi Pond
                  </h3>
                  <div className="settings-group">
                    <label>
                      Small fish
                      <select
                        value={schools}
                        onChange={(e) => setSchools(Number(e.target.value))}
                      >
                        {["Off", "1 school", "2 schools", "3 schools"].map(
                          (label, i) => (
                            <option key={i} value={i}>
                              {label}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                    <details>
                      <summary>Name your koi</summary>
                      <label>
                        Koi
                        <select
                          value={editing}
                          onChange={(e) => {
                            selectName(e.target.value);
                            setRename("");
                          }}
                        >
                          {koiNames.map((name) => (
                            <option value={name} key={name}>
                              {aliases[name] || name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const next = { ...aliases, [editing]: rename.trim() };
                          setAliases(next);
                          saveStorage("koiNames", JSON.stringify(next));
                          setRename("");
                          setNotice("Koi name saved");
                        }}
                      >
                        <input
                          maxLength={16}
                          value={rename}
                          onChange={(e) => setRename(e.target.value)}
                          placeholder={aliases[editing] || editing}
                          aria-label="New koi name"
                        />
                        <button disabled={!rename.trim() && !aliases[editing]}>
                          {rename.trim() ? "Save" : "Reset"}
                        </button>
                      </form>
                      <small>Tap a koi in the pond to select it here.</small>
                    </details>
                  </div>
                </>
              )}
              <h3>
                <Monitor /> Display
              </h3>
              <div className="settings-group">
                <label>
                  Show hints
                  <input
                    type="checkbox"
                    checked={hints}
                    onChange={toggleHints}
                  />
                </label>
                <label>
                  Fade controls after 5 seconds
                  <input type="checkbox" checked={auto} onChange={toggleAuto} />
                </label>
                {frameRate.setting}
                <small>
                  {frameRate.fps === nativeRate
                    ? "Native follows your display refresh rate when possible."
                    : frameRate.fps
                      ? "Lower frame rates use less power."
                      : "Auto uses the default frame rate for each scene."}
                </small>
                <label>
                  Animation speed
                  <input
                    aria-label="Animation speed"
                    type="range"
                    min="25"
                    max="175"
                    step="5"
                    value={speed}
                    onChange={(e) => setSpeed(+e.target.value)}
                  />
                  <output>{speed}%</output>
                </label>
              </div>
              <h3>
                <SlidersHorizontal /> Preferences
              </h3>
              <div className="settings-group">
                {import.meta.env.MODE === "extension" && (
                  <>
                    <NewTabPreference />
                    <button
                      className="space"
                      onClick={() =>
                        window.frameElement?.dispatchEvent(
                          new Event("openwindow:clock"),
                        )
                      }
                    >
                      <PanelsTopLeft /> Return to the clock
                    </button>
                  </>
                )}
                <Weather weather={weather} />
                <details className="shortcuts">
                  <summary>
                    <Keyboard />
                    Keyboard shortcuts
                  </summary>
                  {(Object.keys(keys) as Shortcut[]).map((k) => (
                    <label key={k}>
                      {
                        {
                          hide: "Hide controls",
                          clock: "Clock",
                          sound: "Mute",
                          timer: "Focus timer",
                          fullscreen: "Full screen",
                          next: "Next scene",
                        }[k]
                      }
                      <select
                        value={keys[k]}
                        onChange={(e) => bind(k, e.target.value)}
                      >
                        {Array.from("abcdefghijklmnopqrstuvwxyz").map(
                          (letter) => (
                            <option value={letter} key={letter}>
                              {letter.toUpperCase()}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                  ))}
                  <small>
                    Choosing a key already in use swaps the two shortcuts.
                  </small>
                </details>
              </div>
              {import.meta.env.MODE !== "extension" && <InstallButton />}
              <small className="shortcut-help">
                <kbd>{keys.hide.toUpperCase()}</kbd> Hide or show controls
              </small>
            </>
          )}
        </div>
      </div>
      <Mixer
        scene={scene}
        audio={audio}
        cabinRain={cabin.sky === "rain"}
        onRainStart={
          scene === "cabin" ? () => cabin.setOverride("rain") : undefined
        }
      />
      <div
        popover="auto"
        id="environment"
        className="panel"
        role="dialog"
        aria-label="Scene and lighting"
      >
        <div className="panel-title">
          <strong>Environment</strong>
          <button
            aria-label="Close scene options"
            popoverTarget="environment"
            popoverTargetAction="hide"
          >
            <X />
          </button>
        </div>
        {pond && (
          <div className="bank-list">
            {banksList.map((name, i) => (
              <button
                key={name}
                aria-pressed={banks === i}
                onClick={() => setBanks(i)}
              >
                <span className={"bank bank-" + i} />
                {name}
                {banks === i && <Check />}
              </button>
            ))}
          </div>
        )}
        {scene === "cabin" && (
          <button className="space" onClick={() => cabin.show("Room")}>
            <LampDesk />
            Cabin details
          </button>
        )}
        <label>
          Season
          <select
            value={seasonChoice}
            onChange={(e) => setSeason(Number(e.target.value))}
          >
            {["Auto · " + seasons[season], ...seasons].map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {(pond || river || scene === "ocean") && (
          <label>
            Water clarity
            <input
              type="range"
              min="0"
              max="100"
              value={clarity}
              onChange={(e) => setClarity(+e.target.value)}
            />
            <output>{clarity}%</output>
          </label>
        )}
        {garden && (
          <label>
            Sand
            <select value={sand} onChange={(e) => setSand(+e.target.value)}>
              {["Golden quartz", "White shell", "Volcanic ash"].map(
                (label, i) => (
                  <option key={i} value={i}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>
        )}
        <label>
          Lighting
          <select
            value={lightChoice}
            onChange={(e) =>
              (train ? setTrainLight : setLighting)(Number(e.target.value))
            }
          >
            {periods.map((label, i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="dock">
        {hints && !train && (
          <div className="guide">
            {extra ? (
              tips[scene]
            ) : garden ? (
              gardenTool === "smooth" ? (
                "Drag to smooth the sand · Flick stones to throw"
              ) : gardenTool === "stylus" ? (
                <>
                  <span>
                    Drag to draw a single line · Flick stones to throw
                  </span>
                  <span>Tap for rings · Hold to bloom</span>
                </>
              ) : (
                <>
                  <span>Drag to rake · Tap Rake to change width</span>
                  <span>Flick stones to throw</span>
                </>
              )
            ) : pond ? (
              <>
                {paused ? (
                  "Pond paused"
                ) : (
                  <>
                    <span className="mouse">
                      Touch the water · Drag to lead koi · Alt-click to feed
                    </span>
                    <span className="touch">
                      Tap water or koi · Drag to lead · Hold to feed
                    </span>
                  </>
                )}
              </>
            ) : river ? (
              "Touch the water · Drag the sky to look around"
            ) : (
              <>
                <Move size={14} /> Drag to look around ·{" "}
                <span className="mouse">Shift + scroll</span>
                <span className="touch">Pinch</span> to zoom
              </>
            )}
          </div>
        )}
        <div className="dock-row">
          <button
            className="environment surface"
            popoverTarget="environment"
            aria-label={
              "Scene and lighting, " +
              (pond ? banksList[banks] + ", " : "") +
              period
            }
          >
            {pond && banks === 1 ? <Lotus /> : <MoodIcon />}
            <span>
              {pond
                ? banksList[banks]
                : scene === "stars"
                  ? "Night sky"
                  : period}
              <small>
                {pond && banks === 1 && <MoodIcon />}
                {pond ? period : seasons[season]}
              </small>
            </span>
            <ChevronUp />
          </button>
          <div
            className="controls surface"
            role="group"
            aria-label="Scene controls"
          >
            {pond && (
              <div
                role="group"
                className="koi-counter"
                aria-label={`Koi count: ${population}`}
              >
                <button
                  title="Remove a koi"
                  aria-label="Remove a koi"
                  disabled={population <= 1}
                  onClick={() => setPopulation(population - 1)}
                >
                  <Minus />
                </button>
                <output aria-live="polite">{population} koi</output>
                <button
                  title="Add a koi"
                  aria-label="Add a koi"
                  disabled={population >= maxKoi}
                  onClick={() => setPopulation(population + 1)}
                >
                  <Plus />
                </button>
              </div>
            )}
            {train && <TrainControls {...ride} />}
            {extra &&
              actions[scene].map(([key, name]) => {
                const Icon = actionIcons[key] ?? Volume2;
                const sound =
                  key === "rain" || key === "hearth" || key === "surf"
                    ? key
                    : null;
                return (
                  <button
                    key={key}
                    aria-pressed={sound ? !!mix[sound] : undefined}
                    onClick={() => {
                      if (sound) audio.toggle(sound);
                      else {
                        setPaused(false);
                        document
                          .querySelector(".art canvas")
                          ?.dispatchEvent(
                            new CustomEvent("world-action", { detail: key }),
                          );
                      }
                    }}
                  >
                    <Icon />
                    <span>{name}</span>
                  </button>
                );
              })}
            {objects.map(({ key, label, icon: Icon }) => (
              <button
                data-shortcut={key === "timer" ? "timer" : undefined}
                className={key}
                key={key}
                aria-label={
                  key === "timer"
                    ? timer.running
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
                title={
                  key === "timer"
                    ? timer.rest
                      ? "Break"
                      : "Focus timer"
                    : label
                }
                aria-pressed={
                  key === "clear" || key === "feed" || key === "stone"
                    ? undefined
                    : state[key]
                }
              >
                {key !== "timer" && <Icon />}
                {key === "timer" ? (
                  <>
                    <span className="countdown">
                      <small>{timer.rest ? "Break" : "Focus"}</small>
                      {timer.label}
                    </span>
                    {timer.running ? <Pause /> : <Play />}
                  </>
                ) : key === "rake" ? (
                  <span>Rake ×{teeth}</span>
                ) : pond && key === "stream" ? (
                  <span>Water</span>
                ) : (
                  <span>
                    {key === "rain" && weather.data && scene !== "cabin"
                      ? "Rain audio"
                      : names[key]}
                  </span>
                )}
              </button>
            ))}
            {!timer.running && timer.started && (
              <button
                className="reset"
                title="Reset timer"
                aria-label="Reset timer"
                onClick={timer.reset}
              >
                <RotateCcw />
              </button>
            )}
          </div>
          <div
            className="system-tools surface"
            role="group"
            aria-label="Display controls"
          >
            {garden ? (
              <button
                title="Undo garden change"
                aria-label="Undo garden change"
                disabled={!canUndo}
                onClick={() => gardenApi.current?.undo()}
              >
                <Undo2 />
              </button>
            ) : pond || extra || train ? (
              <button
                title={paused ? "Resume scene" : "Pause scene"}
                aria-label={paused ? "Resume scene" : "Pause scene"}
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
              title={
                "Hide UI (" +
                keys.hide.toUpperCase() +
                ") · Tap the scene to restore"
              }
              aria-label="Hide UI"
              onClick={() => setQuiet(true)}
            >
              <EyeOff />
            </button>
            <button
              data-shortcut="fullscreen"
              title={full ? "Exit full screen" : "Enter full screen"}
              aria-label={full ? "Exit full screen" : "Enter full screen"}
              aria-pressed={full}
              onClick={fullscreen}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
      </section>
      <div role="status" className={notice ? "notice surface" : "sr"}>
        {notice}
      </div>
    </main>
  );
}
function dismissSplash() {
  const splash = document.getElementById("ow-splash");
  if (!splash || splash.classList.contains("ow-leaving")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    splash.remove();
    return;
  }
  splash.classList.add("ow-leaving");
  const remove = () => splash.remove();
  splash.addEventListener("transitionend", remove, { once: true });
  window.setTimeout(remove, 450);
}
const root = createRoot(document.getElementById("root")!);
function syncVisibility() {
  document.documentElement.toggleAttribute("data-hidden", document.hidden);
}
syncVisibility();
document.addEventListener("visibilitychange", syncVisibility);
if (import.meta.env.MODE === "extension") {
  // Leaving the room removes its iframe. Run the renderer and worker cleanup
  // hooks now instead of waiting for collection of the detached document.
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) root.unmount();
  });
}
root.render(<App />);
