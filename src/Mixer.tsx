import { useEffect, useRef, useState } from "react";
import {
  Bird,
  TrainFront,
  Flame,
  Wind,
  Waves,
  Disc3,
  CloudRain,
  CloudLightning,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  ambience,
  defaultSandVolume,
  mute,
  setLevel,
  setSandVolume,
  sounds,
  type Sound,
} from "./audio";
import { Rake } from "./Illustration";
import {
  readNumber,
  storage,
  saveStorage,
  type SceneName,
} from "./preferences";

const labels = {
  sand: "Sand",
  rails: "Rails",
  hearth: "Fire",
  surf: "Surf",
  rain: "Rain",
  stream: "Water",
  wind: "Wind",
  birds: "Birds",
  thunder: "Thunder",
  vinyl: "Vinyl",
};
const icons = {
  sand: Rake,
  rails: TrainFront,
  hearth: Flame,
  surf: Waves,
  rain: CloudRain,
  stream: Waves,
  wind: Wind,
  birds: Bird,
  thunder: CloudLightning,
  vinyl: Disc3,
};
const defaults = {
  sand: defaultSandVolume,
  rails: 52,
  hearth: 60,
  surf: 60,
  rain: 65,
  stream: 65,
  birds: 40,
  wind: 38,
  thunder: 42,
  vinyl: 63,
};
export type Mix = Partial<Record<Sound, number>>;

export function useMixer(scene: SceneName, notify: (message: string) => void) {
  const [mix, setMix] = useState<Mix>({});
  // Sand is gesture feedback, so it doesn't start a loop or follow the sleep timer.
  const [sand, setSand] = useState(() =>
    storage("sandMuted") === "true"
      ? 0
      : readNumber("volume.sand", defaults.sand, 1, 100),
  );
  useEffect(() => setSandVolume(sand), [sand]);
  // An empty cabin mix needs a gesture to start the weather sound, even
  // if the previous session ended with the speaker on.
  const [muted, setMuted] = useState(
    () => scene === "cabin" || scene === "train" || initialMute(scene),
  );
  const requests = useRef(new Map<Sound, number>());
  function initialMute(name: SceneName) {
    return name === "garden"
      ? storage("gardenMuted") === "true"
      : name === "pond" || storage("muted") !== "false";
  }
  useEffect(() => mute(muted), [muted]);
  function master(value: boolean, name = scene) {
    setMuted(value);
    if (name !== "pond")
      saveStorage(name === "garden" ? "gardenMuted" : "muted", String(value));
  }
  function start(key: Sound, name: SceneName) {
    const request = (requests.current.get(key) ?? 0) + 1;
    requests.current.set(key, request);
    void ambience(key, true, name).catch(() => {
      if (requests.current.get(key) !== request) return;
      setMix((current) => ({ ...current, [key]: 0 }));
      notify(labels[key] + " couldn’t play. Check your audio settings.");
    });
  }
  function stop(key: Sound) {
    requests.current.set(key, (requests.current.get(key) ?? 0) + 1);
    void ambience(key, false);
  }
  function level(key: Sound | "sand", value: number) {
    if (key === "sand") {
      setSand(value);
      saveStorage("sandMuted", String(!value));
      if (value) {
        saveStorage("volume.sand", String(value));
        if (muted) master(false);
      }
      return;
    }
    if (value) {
      setLevel(key, value / 100);
      if (!mix[key]) start(key, scene);
      if (muted) master(false);
      saveStorage("volume." + key, String(value));
    } else stop(key);
    setMix((current) => ({ ...current, [key]: value }));
  }
  function toggle(key: Sound | "sand") {
    const current = key === "sand" ? sand : mix[key];
    level(
      key,
      current ? 0 : readNumber("volume." + key, defaults[key], 1, 100),
    );
  }
  function switchMix(
    name: SceneName,
    next: Mix = {},
    silent = ((name === "cabin" || name === "train") &&
      !Object.values(next).some(Boolean)) ||
      initialMute(name),
  ) {
    for (const key of sounds) {
      stop(key);
      const value = next[key];
      if (value) {
        setLevel(key, value / 100);
        start(key, name);
      }
    }
    setMix(next);
    setMuted(silent);
  }
  function toggleMute(cabinRain = false) {
    if (muted && scene !== "garden" && !Object.values(mix).some(Boolean)) {
      toggle(
        scene === "train"
          ? "rails"
          : scene === "ocean"
            ? "surf"
            : scene === "fireplace"
              ? "hearth"
              : scene === "window" || (scene === "cabin" && cabinRain)
                ? "rain"
                : scene === "cabin" || scene === "stars"
                  ? "wind"
                  : "stream",
      );
    } else master(!muted);
  }
  const [sleep, setSleep] = useState(() =>
    readNumber("sleep", 0, 0, Number.MAX_SAFE_INTEGER),
  );
  function sleepFor(n: number) {
    const end = n ? Date.now() + n * 60000 : 0;
    setSleep(end);
    saveStorage("sleep", String(end));
  }
  useEffect(() => {
    if (!sleep) return;
    const onSleep = () => {
      if (Date.now() < sleep) return;
      sounds.forEach(stop);
      window.dispatchEvent(new Event("ambience-sleep"));
      setMix({});
      sleepFor(0);
      notify("Sleep timer ended. Ambient sounds stopped.");
    };
    const timeout = window.setTimeout(
      onSleep,
      Math.max(0, sleep - Date.now() + 50),
    );
    document.addEventListener("visibilitychange", onSleep);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onSleep);
    };
  }, [sleep, notify]);
  return {
    mix,
    sand,
    muted,
    level,
    toggle,
    toggleMute,
    switchMix,
    sleep,
    sleepFor,
  };
}

export function Mixer({
  scene,
  audio,
  cabinRain,
  onRainStart,
}: {
  scene: SceneName;
  audio: ReturnType<typeof useMixer>;
  cabinRain?: boolean;
  onRainStart?: () => void;
}) {
  return (
    <div
      popover="auto"
      id="mixer"
      className="panel"
      role="dialog"
      aria-label="Sound mixer"
    >
      <div className="panel-title">
        <strong>Sound mixer</strong>
        <button
          aria-label="Close mixer"
          popoverTarget="mixer"
          popoverTargetAction="hide"
        >
          <X />
        </button>
      </div>
      {(["sand", ...sounds] as const).map((key) => {
        if (key === "sand" && scene !== "garden") return null;
        if (key === "rails" && scene !== "train") return null;
        if (key === "vinyl" && scene !== "cabin") return null;
        if (
          (key === "surf" && scene !== "ocean") ||
          (key === "hearth" && scene !== "fireplace" && scene !== "cabin")
        )
          return null;
        const Icon = icons[key],
          value = key === "sand" ? audio.sand : (audio.mix[key] ?? 0);
        const label =
          key === "stream" && scene === "river" ? "River" : labels[key];
        return (
          <div key={key} className="mix-line">
            <button
              title={value ? "Turn off " + label : "Turn on " + label}
              aria-pressed={!!value}
              onClick={() => {
                if (key === "rain" && !value) onRainStart?.();
                audio.toggle(key);
              }}
            >
              <Icon />
              {label}
            </button>
            <input
              aria-label={label + " volume"}
              type="range"
              min="0"
              max="100"
              value={value}
              aria-valuetext={value + "%"}
              onChange={(e) => {
                const next = e.target.valueAsNumber;
                if (key === "rain" && !value && next) onRainStart?.();
                audio.level(key, next);
              }}
            />
            <output>{value}%</output>
          </div>
        );
      })}
      <label>
        Sleep timer
        <select
          value={audio.sleep ? "scheduled" : "0"}
          onChange={(e) => audio.sleepFor(Number(e.target.value))}
        >
          {audio.sleep > 0 && (
            <option value="scheduled" disabled>
              Until{" "}
              {new Date(audio.sleep).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </option>
          )}
          {[0, 10, 20, 30, 45, 60, 90, 120].map((n) => (
            <option key={n} value={n}>
              {n ? n + " min" : "Off"}
            </option>
          ))}
        </select>
      </label>
      <button className="master" onClick={() => audio.toggleMute(cabinRain)}>
        {audio.muted ? <VolumeX /> : <Volume2 />}
        {audio.muted ? "Turn sound on" : "Mute ambience"}
      </button>
    </div>
  );
}
