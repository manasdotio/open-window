import { useEffect, useRef, useState } from "react";
import {
  Disc3,
  BookOpen,
  House,
  ExternalLink,
  X,
  Trash2,
  Plus,
} from "lucide-react";
import { setCabinAcoustics } from "./audio";
import type { useMixer } from "./Mixer";
import { readJSON, saveStorage, storage, readNumber } from "./preferences";
import { recordLink } from "./recordLink";
import { YouTubePlayer } from "./YouTubePlayer";

type AudioMix = ReturnType<typeof useMixer>;
type Page = "Vinyl" | "Journal" | "Room";
export type CabinWeather = "clear" | "rain" | "snow";
export type CabinAction =
  | "candle"
  | "window"
  | "cat"
  | "mug"
  | "books"
  | "note"
  | "photo"
  | "tree"
  | "lights"
  | "stove";
type RecordEntry = { name: string; href: string };
const defaultPlaylists = [
  {
    name: "Popular · Top 50 Global",
    href: "https://open.spotify.com/playlist/37i9dQZEVXbMDoHDwVN2tF",
    removedKey: "popularRemoved",
  },
  {
    name: "Calm · Peaceful Piano",
    href: "https://open.spotify.com/playlist/37i9dQZF1DX4sWSpwq3LiO",
    removedKey: "calmRemoved",
  },
];

function savedRecords() {
  const list = readJSON<RecordEntry[]>("records", []);
  const records = Array.isArray(list)
    ? list.filter(
        (r) =>
          r &&
          typeof r.name === "string" &&
          typeof r.href === "string" &&
          recordLink(r.href),
      )
    : [];
  for (const { name, href, removedKey } of defaultPlaylists) {
    if (
      storage(removedKey) !== "true" &&
      !records.some((r) => recordLink(r.href)?.href === href)
    ) {
      records.push({ name, href });
    }
  }
  return records;
}
export function useCabin(
  active: boolean,
  audio: AudioMix,
  notify: (message: string) => void,
  liveWeather?: CabinWeather,
) {
  const [page, setPage] = useState<Page>("Vinyl");
  const [record, load] = useState<ReturnType<typeof recordLink>>();
  const display = useRef<HTMLDivElement>(null);
  const cameraView = useRef({ yaw: 0.126, pitch: 0.224, radius: 5.06 });
  const [playing, setPlaying] = useState(false);
  const [candle, setCandle] = useState(true);
  const [open, setOpen] = useState(false);
  const [rainIntensity, setRainIntensity] = useState(() =>
    readNumber("rainIntensity", 1, 0, 2),
  );
  const [lights, setLights] = useState(() => readNumber("fairy", 80, 0, 100));
  const [tint, setTint] = useState(() => readNumber("bulbTint", 0, 0, 3));
  // The pane can be wet even when audio is muted, unavailable or asleep.
  const [override, setOverride] = useState<CabinWeather>();
  const sky = override ?? liveWeather ?? "rain";
  function chooseWeather(next: CabinWeather) {
    setOverride(next);
    if (next === "rain") setOpen(false);
    if ((next === "rain") !== !!audio.mix.rain) audio.toggle("rain");
  }
  function toggleRain() {
    chooseWeather(sky === "rain" ? "clear" : "rain");
  }
  const [name, setName] = useState(() => storage("catName") ?? "Maple");
  const [photo, setPhoto] = useState(() => storage("postcard") ?? "");
  const [coffee, refill] = useState(0);
  const [water, waterTree] = useState(0);
  useEffect(() => {
    const stop = () => load(undefined);
    window.addEventListener("ambience-sleep", stop);
    return () => window.removeEventListener("ambience-sleep", stop);
  }, []);
  useEffect(() => {
    if (!active) load(undefined);
    setCabinAcoustics(active && open, active ? rainIntensity : 1);
  }, [active, open, rainIntensity]);
  useEffect(() => () => setCabinAcoustics(false, 1), []);
  function show(tab: Page) {
    setPage(tab);
    // Let the canvas pointerup finish dismissing any previous popover first.
    requestAnimationFrame(() =>
      document.getElementById("cabin-panel")?.showPopover(),
    );
  }
  function brightness(n: number) {
    setLights(n);
    saveStorage("fairy", String(n));
  }
  function act(key: CabinAction) {
    switch (key) {
      case "cat":
        notify("You pet " + (name.trim() || "Maple"));
        break;
      case "mug":
        refill((n) => n + 1);
        notify("Fresh coffee");
        break;
      case "tree":
        waterTree((n) => n + 1);
        notify("Bonsai watered · Focus minutes help it grow");
        break;
      case "candle":
        setCandle(!candle);
        break;
      case "window":
        setOpen(!open);
        if (
          !open &&
          !audio.mix.wind &&
          !audio.mix.birds &&
          !audio.mix.rain &&
          !audio.mix.thunder
        )
          audio.toggle(sky === "rain" ? "rain" : "wind");
        break;
      case "lights":
        brightness(lights ? 0 : 80);
        break;
      case "stove":
        audio.toggle("hearth");
        break;
      case "note":
      case "books":
        show("Journal");
        break;
      case "photo":
        show("Room");
        break;
    }
  }
  return {
    page,
    setPage,
    show,
    record,
    setPlaying,
    spinning: record?.provider === "Spotify" || playing,
    load,
    name,
    setName,
    brightness,
    setTint,
    sky,
    chooseWeather,
    toggleRain,
    setRainIntensity,
    setOverride,
    manualWeather: !!liveWeather && !!override,
    setPhoto,
    objects: {
      display,
      cameraView,
      act,
      candle,
      open,
      rainIntensity,
      lights,
      tint,
      snow: sky === "snow",
      photo,
      coffee,
      water,
      fire: !!audio.mix.hearth,
      thunder: !!audio.mix.thunder,
    },
  };
}
type Cabin = ReturnType<typeof useCabin>;
export type CabinObjects = Cabin["objects"];
function Records({ cabin, audio }: { cabin: Cabin; audio: AudioMix }) {
  const [list, setList] = useState(savedRecords);
  const [error, setError] = useState("");
  function save(items: RecordEntry[]) {
    setList(items);
    saveStorage("records", JSON.stringify(items));
  }
  function choose(href: string) {
    const item = recordLink(href);
    if (import.meta.env.MODE === "extension" && item?.provider === "YouTube") {
      cabin.load(undefined);
      window.open(item.href, "_blank", "noopener,noreferrer");
      return;
    }
    cabin.load(item);
    document.getElementById("cabin-panel")?.hidePopover();
  }
  return (
    <>
      <h3>Spotify or YouTube Music</h3>
      <form
        className="record-form"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const item = recordLink(String(data.get("url")));
          if (!item) {
            setError(
              "Paste a full open.spotify.com, YouTube or YouTube Music link.",
            );
            return;
          }
          const name =
            String(data.get("name")).trim() ||
            list.find((r) => r.href === item.href)?.name ||
            item.provider + " " + item.kind + " · " + item.id.slice(-5);
          save([
            { name, href: item.href },
            ...list.filter((r) => r.href !== item.href),
          ]);
          setError("");
          e.currentTarget.reset();
          choose(item.href);
        }}
      >
        <input
          required
          name="url"
          aria-label="Music link"
          placeholder="Paste a track or playlist link"
          autoComplete="off"
        />
        <input
          name="name"
          maxLength={64}
          aria-label="Record name"
          placeholder="Name it (optional)"
        />
        <button>
          <Plus />
          Load
        </button>
      </form>
      {error && <small role="alert">{error}</small>}
      <small>
        {import.meta.env.MODE === "extension"
          ? "YouTube opens in a separate tab. "
          : "YouTube will try to start when you load a link. "}
        For Spotify, press play
        in the player. Some tracks only play in the original app.
      </small>
      <label>
        Vinyl crackle
        <input
          type="checkbox"
          checked={!!audio.mix.vinyl}
          onChange={() => audio.toggle("vinyl")}
        />
      </label>
      {list.length > 0 && <h3>Saved records</h3>}
      {list.map((r) => (
        <div className="saved" key={r.href}>
          <button className="space" onClick={() => choose(r.href)}>
            <Disc3 />
            <span>{r.name}</span>
          </button>
          <button
            aria-label={"Remove " + r.name}
            onClick={() => {
              const href = recordLink(r.href)?.href;
              const preset = defaultPlaylists.find((p) => p.href === href);
              if (preset) saveStorage(preset.removedKey, "true");
              save(list.filter((x) => x !== r));
              if (cabin.record?.href === r.href) cabin.load(undefined);
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
  );
}
function Journal() {
  return (
    <>
      {[
        ["note", "Notebook", "Write down a thought…"],
        ["books", "Reading list", "Books, articles and links…"],
      ].map(([key, label, hint]) => (
        <div key={key}>
          <h3>{label}</h3>
          <textarea
            rows={key === "note" ? 6 : 3}
            aria-label={label}
            placeholder={hint}
            defaultValue={storage(key) ?? ""}
            onChange={(e) => saveStorage(key, e.target.value)}
          />
        </div>
      ))}
      <small>Saved in this browser.</small>
    </>
  );
}
function Room({ cabin, audio }: { cabin: Cabin; audio: AudioMix }) {
  const { objects: o } = cabin;
  const [error, setError] = useState("");
  async function upload(file: File) {
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = 360;
      canvas.height = 394;
      const scale = Math.max(360 / image.width, 394 / image.height);
      const w = image.width * scale,
        h = image.height * scale;
      const c = canvas.getContext("2d")!;
      c.fillStyle = "#f7e9c4";
      c.fillRect(0, 0, 360, 394);
      c.save();
      c.beginPath();
      c.rect(12, 12, 336, 350);
      c.clip();
      c.drawImage(image, (360 - w) / 2, (394 - h) / 2, w, h);
      c.restore();
      image.close();
      const url = canvas.toDataURL("image/jpeg", 0.85);
      cabin.setPhoto(url);
      saveStorage("postcard", url);
      setError("");
    } catch {
      setError("Choose a readable photo.");
    }
  }
  return (
    <>
      <label>
        Fairy lights
        <input
          type="range"
          min="0"
          max="100"
          value={o.lights}
          onChange={(e) => cabin.brightness(+e.target.value)}
        />
        <output>{o.lights}%</output>
      </label>
      <label>
        Light color
        <select
          value={o.tint}
          onChange={(e) => {
            cabin.setTint(+e.target.value);
            saveStorage("bulbTint", e.target.value);
          }}
        >
          {["Amber", "Rose", "Sea glass", "Lavender"].map((t, i) => (
            <option key={t} value={i}>
              {t}
            </option>
          ))}
        </select>
      </label>
      {(
        [
          ["candle", "Candle", o.candle],
          ["window", "Open window", o.open],
          ["stove", "Fireplace", o.fire],
        ] as const
      ).map(([key, label, on]) => (
        <label key={key}>
          {label}
          <input type="checkbox" checked={on} onChange={() => o.act(key)} />
        </label>
      ))}
      <label>
        Window rain
        <input
          type="checkbox"
          checked={cabin.sky === "rain"}
          onChange={cabin.toggleRain}
        />
      </label>
      <label>
        Rainfall
        <select
          value={o.rainIntensity}
          onChange={(e) => {
            cabin.setRainIntensity(Number(e.target.value));
            saveStorage("rainIntensity", e.target.value);
          }}
        >
          <option value="0">Drizzle</option>
          <option value="1">Steady</option>
          <option value="2">Downpour</option>
        </select>
      </label>
      <label>
        Snowfall
        <input
          type="checkbox"
          checked={o.snow}
          onChange={() => cabin.chooseWeather(o.snow ? "clear" : "snow")}
        />
      </label>
      {cabin.manualWeather && (
        <button className="space" onClick={() => cabin.setOverride(undefined)}>
          Resume live weather
        </button>
      )}
      <label>
        Distant thunder
        <input
          type="checkbox"
          checked={o.thunder}
          onChange={() => audio.toggle("thunder")}
        />
      </label>
      <label>
        Birdsong
        <input
          type="checkbox"
          checked={!!audio.mix.birds}
          onChange={() => audio.toggle("birds")}
        />
      </label>
      <label>
        Cat name
        <input
          maxLength={25}
          value={cabin.name}
          onChange={(e) => {
            cabin.setName(e.target.value);
            saveStorage("catName", e.target.value);
          }}
        />
      </label>
      <label>
        Postcard
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </label>
      {o.photo && (
        <button
          onClick={() => {
            cabin.setPhoto("");
            saveStorage("postcard", "");
          }}
        >
          Restore artwork
        </button>
      )}
      {error && <small role="alert">{error}</small>}
      <small>
        Tap the mug to refill it, the tree to water it, or the cat to pet it.
        Tap the notebook or books to write.
      </small>
    </>
  );
}
export function Turntable({ cabin }: { cabin: Cabin }) {
  const r = cabin.record;
  if (!r) return null;
  return (
    <div
      className="turntable-lid"
      role="group"
      aria-label="Music player"
      ref={cabin.objects.display}
    >
      {import.meta.env.MODE !== "extension" && r.provider === "YouTube" ? (
        <YouTubePlayer src={r.src} onPlaying={cabin.setPlaying} />
      ) : (
        <iframe
          title="Spotify player"
          src={r.src}
          height={152}
          allow="autoplay; encrypted-media; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      )}
      <div className="deck-controls">
        <button
          aria-label="Saved records"
          title="Saved records"
          onClick={() => cabin.show("Vinyl")}
        >
          <Disc3 />
        </button>
        <a
          href={r.href}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in original app"
        >
          {r.href.startsWith("https://music.youtube.com/")
            ? "YouTube Music"
            : r.provider}
          <ExternalLink />
        </a>
        <button
          aria-label="Stop music"
          title="Stop music"
          onClick={() => cabin.load(undefined)}
        >
          <X />
        </button>
      </div>
    </div>
  );
}
export function CabinPanel({
  cabin,
  audio,
}: {
  cabin: Cabin;
  audio: AudioMix;
}) {
  return (
    <div
      id="cabin-panel"
      popover="auto"
      className="panel"
      role="dialog"
      aria-label="Cabin controls"
    >
      <div className="panel-title">
        <strong>
          {cabin.page === "Vinyl"
            ? "Record player"
            : cabin.page === "Room"
              ? "Cabin details"
              : "Desk journal"}
        </strong>
        <button
          aria-label="Close cabin controls"
          popoverTarget="cabin-panel"
          popoverTargetAction="hide"
        >
          <X />
        </button>
      </div>
      <div className="tabs">
        {(
          [
            ["Vinyl", Disc3],
            ["Journal", BookOpen],
            ["Room", House],
          ] as const
        ).map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={cabin.page === name}
            onClick={() => cabin.setPage(name)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      {cabin.page === "Vinyl" ? (
        <Records cabin={cabin} audio={audio} />
      ) : cabin.page === "Journal" ? (
        <Journal />
      ) : (
        <Room cabin={cabin} audio={audio} />
      )}
    </div>
  );
}
