import {
  Check,
  CloudRain,
  Flame,
  Stars,
  Waves,
  Sprout,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";
import { Koi, Cabin, River, Lotus, Seedling } from "./Illustration";
import { scenes, visibleScenes as all, type SceneName } from "./preferences";
import type { NewScene } from "./CanvasWorld";
export const tips = {
  window: "Draw on the misted glass · Watch droplets merge",
  fireplace: "Tap the fire to add a log · Adjust the heat",
  stars: "Tap bright stars in sequence · Use Guide to reveal the pattern",
  ocean: "Touch the surf · Draw in the sand and let the tide erase it",
  terrarium: "Tap a plant to water it · Add seedlings to fill the jar",
};
export const actions: Record<NewScene, [string, string][]> = {
  window: [
    ["fog", "Mist"],
    ["storm", "Rainfall"],
    ["rain", "Rain sound"],
  ],
  fireplace: [
    ["add", "Add log"],
    ["heat", "Heat"],
    ["hearth", "Crackle"],
  ],
  stars: [
    ["guide", "Guide"],
    ["next", "Next sky"],
    ["reset", "Clear"],
  ],
  ocean: [
    ["wave", "Wave"],
    ["erase", "Clear"],
    ["surf", "Surf"],
  ],
  terrarium: [
    ["seed", "Plant"],
    ["water", "Water"],
  ],
};
const icons = {
  pond: Koi,
  cabin: Cabin,
  river: River,
  greenhouse: Seedling,
  garden: Lotus,
  window: CloudRain,
  fireplace: Flame,
  stars: Stars,
  ocean: Waves,
  terrarium: Sprout,
};
export function SceneMenu({
  scene,
  select,
}: {
  scene: SceneName;
  select: (s: SceneName) => void;
}) {
  const Icon = icons[scene];
  const go = (step: number) =>
    select(all[(all.indexOf(scene) + step + all.length) % all.length]);
  return (
    <nav className="scenes surface" aria-label="Choose scene">
      <button
        title="Previous scene"
        aria-label="Previous scene"
        onClick={() => go(-1)}
      >
        <ChevronLeft />
      </button>
      <button
        className="current-scene"
        popoverTarget="scene-list"
        title="All scenes"
      >
        {scene === "greenhouse" ? <Sprout /> : <Icon />}
        {scenes[scene]}
        <ChevronDown />
      </button>
      <button
        data-shortcut="next"
        title="Next scene"
        aria-label="Next scene"
        onClick={() => go(1)}
      >
        <ChevronRight />
      </button>
      <div className="panel" id="scene-list" popover="auto">
        {all.map((id) => {
          const Mark = icons[id];
          return (
            <button
              key={id}
              aria-pressed={id === scene}
              popoverTarget="scene-list"
              popoverTargetAction="hide"
              onClick={() => select(id)}
            >
              <Mark />
              {scenes[id]}
              {id === scene && <Check className="selected-mark" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
