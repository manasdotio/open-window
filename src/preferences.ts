export const storage = (key: string) => {
  try {
    return (
      localStorage.getItem(`openwindow.${key}`) ??
      localStorage.getItem(`stillroom.${key}`)
    );
  } catch {
    return null;
  }
};
export const saveStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(`openwindow.${key}`, value);
  } catch {}
};

export function readNumber(
  key: string,
  fallback: number,
  min: number,
  max: number,
) {
  const n = Number(storage(key) ?? fallback);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}
export const scenes = {
  pond: "Koi Pond",
  cabin: "Cabin",
  river: "River",
  greenhouse: "Greenhouse",
  garden: "Garden",
  window: "Rainy Window",
  fireplace: "Fireplace",
  stars: "Stargazing",
  ocean: "Ocean Shore",
  terrarium: "Terrarium",
};
export type SceneName = keyof typeof scenes;
export const isScene = (s: unknown): s is SceneName =>
  typeof s === "string" && Object.hasOwn(scenes, s);
// Unlisted scenes and their saved Spaces stay intact while work continues.
export const visibleScenes: SceneName[] = [
  "pond",
  "cabin",
  "greenhouse",
  "garden",
];
export const isVisibleScene = (value: unknown): value is SceneName =>
  isScene(value) && visibleScenes.includes(value);
export const seasons = ["Spring", "Summer", "Autumn", "Winter"];
export type Climate = {
  speed: number;
  season: number;
  clarity: number;
  growth: number;
  tree: boolean;
  aliases: Record<string, string>;
  snow: boolean;
  live: boolean;
};
export function readJSON<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(storage(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export const banksList = [
  "Blue Spring",
  "Lotus Garden",
  "Willow Landing",
  "Sky Mirror",
];
export const periods = [
  "Local time",
  "Morning light",
  "Afternoon light",
  "Golden hour",
  "Cozy night",
];
