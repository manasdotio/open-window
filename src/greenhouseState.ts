export const flowers = [
  { name: "Daisy", unlock: 0, needs: 10, color: "#fffef1", shade: "#eece9f" },
  { name: "Tulip", unlock: 0, needs: 15, color: "#f4b39a", shade: "#a33135" },
  {
    name: "Sunflower",
    unlock: 0,
    needs: 20,
    color: "#ffc044",
    shade: "#9b471d",
  },
  {
    name: "Lavender",
    unlock: 0,
    needs: 15,
    color: "#c7b1db",
    shade: "#594973",
  },
  {
    name: "Blue cosmos",
    unlock: 25,
    needs: 25,
    color: "#bce9ff",
    shade: "#4670d5",
  },
  {
    name: "Moonflower",
    unlock: 60,
    needs: 30,
    color: "#fffef6",
    shade: "#aa91e6",
  },
];
export const visitors = ["Butterfly", "Ladybug", "Snail"];
export type Pot = {
  kind: number;
  style: number;
  planted: number;
  water: number;
};
export type Collection = { pots: Pot[]; blooms: number[]; friends: number[] };

export function readCollection(
  minutes: number,
  saved: Collection | null,
): Collection {
  if (
    Array.isArray(saved?.pots) &&
    saved.pots.length === 5 &&
    saved.pots.every(
      (p) =>
        p &&
        Number.isInteger(p.kind) &&
        p.kind >= -1 &&
        p.kind < flowers.length &&
        Number.isInteger(p.style) &&
        p.style >= 0 &&
        p.style < 5 &&
        Number.isInteger(p.water) &&
        p.water >= 0 &&
        Number.isFinite(p.planted) &&
        p.planted >= 0,
    ) &&
    Array.isArray(saved.blooms) &&
    Array.isArray(saved.friends) &&
    saved.blooms.every((id) => Number.isInteger(id) && flowers[id]) &&
    saved.friends.every((id) => Number.isInteger(id) && visitors[id])
  )
    return saved;
  return {
    pots: [0, 1, 2, -1, 3].map((kind, style) => ({
      kind,
      style,
      planted: minutes,
      water: kind === 1 ? 9 : (flowers[kind]?.needs ?? 0),
    })),
    blooms: [0, 2, 3],
    friends: [],
  };
}

export function progress(p: Pot, minutes: number) {
  if (p.kind < 0) return 0;
  return Math.min(
    flowers[p.kind].needs,
    p.water + Math.max(0, minutes - p.planted),
  );
}

export function layout(w: number, h: number) {
  const double = h > w * 1.12 && h > 505;
  const bottom =
    h -
    (h <= 490
      ? w < 600
        ? 146
        : 86
      : w <= 940
        ? w <= 520
          ? 177
          : 196
        : Math.max(155, h * 0.23));
  const width = Math.max(
    1,
    Math.min(
      w / (double ? 3.28 : 5.65),
      (bottom - (double ? 78 : 70)) / (double ? 3.36 : 1.65),
    ),
  );
  const upper = double
    ? bottom - Math.max(width * 1.68, (bottom - 70) * 0.47)
    : bottom;
  const pots = Array.from({ length: 5 }, (_, i) => ({
    x: w / 2 + (double ? (i < 2 ? i - 0.5 : i - 3) : i - 2) * width * 1.05,
    y: double && i < 2 ? upper : bottom,
  }));
  return { width, pots, upper, bottom, double };
}
