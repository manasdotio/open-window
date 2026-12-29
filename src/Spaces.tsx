import { useState } from "react";
import { ChevronRight, Bookmark, X, Plus, Sunrise } from "lucide-react";
import { sceneIcons } from "./SceneMenu";
import { sounds } from "./audio";
import type { Mix } from "./Mixer";
import {
  scenes,
  isScene,
  isVisibleScene,
  storage,
  saveStorage,
  type SceneName,
} from "./preferences";
import { maxKoi } from "./koi";

export type Space = {
  scene: SceneName;
  cabinWeather?: import("./Cabin").CabinWeather;
  season?: number;
  speed?: number;
  clarity?: number;
  sand?: number;
  banks: number;
  lighting: number;
  schools: number;
  population: number;
  lamp: boolean;
  lanterns: boolean;
  mix: Mix;
  muted: boolean;
};
type Favorite = Space & { name: string };
const base = {
  population: 9,
  schools: 2,
  lamp: true,
  lanterns: true,
  muted: false,
  banks: 3,
};
const rituals: Favorite[] = [
  {
    ...base,
    name: "Morning focus",
    scene: "pond",
    lighting: 1,
    mix: { birds: 29, stream: 48 },
  },
  {
    ...base,
    name: "Night train",
    scene: "train",
    lighting: 4,
    mix: { rails: 48, rain: 31 },
  },
  {
    ...base,
    name: "Bedtime rain",
    scene: "cabin",
    lighting: 4,
    mix: { rain: 41, wind: 18 },
  },
];
function optionalRange(n: number | undefined, low: number, high: number) {
  return n === undefined || (Number.isInteger(n) && n >= low && n <= high);
}
function readSpaces(): Favorite[] {
  try {
    const list: Favorite[] = JSON.parse(storage("spaces") || "[]");
    for (const item of list) {
      if (String(item?.scene) === "greenhouse") item.scene = "train";
    }
    return list.filter(
      (s) =>
        s &&
        typeof s.name === "string" &&
        isScene(s.scene) &&
        (s.cabinWeather === undefined ||
          ["rain", "clear", "snow"].includes(s.cabinWeather)) &&
        optionalRange(s.season, 0, 4) &&
        optionalRange(s.speed, 25, 175) &&
        optionalRange(s.sand, 0, 2) &&
        optionalRange(s.clarity, 0, 100) &&
        [s.lighting, s.banks, s.schools, s.population].every(
          Number.isInteger,
        ) &&
        s.lighting >= 0 &&
        s.lighting <= 4 &&
        s.banks >= 0 &&
        s.banks <= 3 &&
        s.schools >= 0 &&
        s.schools <= 3 &&
        s.population >= 1 &&
        s.population <= maxKoi &&
        s.mix &&
        sounds.every((key) => {
          const volume = s.mix[key] ?? 0;
          return Number.isInteger(volume) && volume >= 0 && volume <= 100;
        }),
    );
  } catch {
    return [];
  }
}
export function Spaces({
  current,
  apply,
}: {
  current: Space;
  apply: (space: Space) => void;
}) {
  const [favorites, setFavorites] = useState(readSpaces);
  const [name, setName] = useState("");
  const visible = favorites.filter((space) => isVisibleScene(space.scene));
  const duplicate = visible.some(
    (item) => item.name.toLowerCase() === name.trim().toLowerCase(),
  );
  function update(next: Favorite[]) {
    setFavorites(next);
    saveStorage("spaces", JSON.stringify(next));
  }
  return (
    <>
      <h3>
        <Sunrise /> Daily rituals
      </h3>
      <div className="settings-group">
        {rituals.map((space) => {
          const Icon = sceneIcons[space.scene];
          return (
            <button
              key={space.name}
              className="space"
              onClick={() => apply(space)}
            >
              <Icon />
              <span>
                {space.name}
                <small>{scenes[space.scene]}</small>
              </span>
              <ChevronRight />
            </button>
          );
        })}
      </div>
      <h3>
        <Bookmark /> My spaces
      </h3>
      {visible.map((space) => (
        <div key={space.name} className="saved">
          <button className="space" onClick={() => apply(space)}>
            <Bookmark />
            <span>{space.name}</span>
          </button>
          <button
            title="Remove favorite"
            aria-label={"Remove " + space.name}
            onClick={() => update(favorites.filter((item) => item !== space))}
          >
            <X />
          </button>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || duplicate) return;
          update([...favorites, { ...current, name: name.trim() }]);
          setName("");
        }}
      >
        <input
          aria-label="Space name"
          placeholder="Name this space"
          maxLength={32}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={duplicate || !name.trim()}>
          <Plus />
          Save
        </button>
      </form>
      <small>
        {duplicate
          ? "Choose a different name."
          : "Save the scene, lighting and sound mix on this device."}
      </small>
    </>
  );
}
