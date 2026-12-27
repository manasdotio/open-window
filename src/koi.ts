import { seeded } from "./pondArt";

export type Point = { x: number; y: number };
type Mark = { joint: number; offset: number; radius: number; color: string };
export type Koi = Point & {
  name: string;
  angle: number;
  speed: number;
  phase: number;
  rhythm: number;
  turnRate: number;
  effort: number;
  length: number;
  color: string;
  fin: string;
  veil: number;
  pace: number;
  curiosity: number;
  depth: number;
  eaten: number;
  startle: number;
  escape: number;
  spots: Mark[];
  spine: Point[];
};

const tau = Math.PI * 2;
export const profile = [
  0.039, 0.084, 0.106, 0.117, 0.122, 0.122, 0.114, 0.104, 0.091, 0.075, 0.059,
  0.045, 0.034, 0.029, 0.029,
];
const breeds = [
  {
    name: "Hana",
    base: "#fff5df",
    fin: "#fff4de",
    ink: ["#ff5925", "#d93814"],
    veil: 0.27,
    pace: 0.94,
    curiosity: 1,
  },
  {
    name: "Kohaku",
    base: "#ffb326",
    fin: "#ffe6a1",
    ink: ["#f2790a", "#ffe177"],
    veil: 1,
    pace: 0.76,
    curiosity: 0.72,
  },
  {
    name: "Sumi",
    base: "#fff9ed",
    fin: "#ffefd2",
    ink: ["#f33b18", "#202439"],
    veil: 0.14,
    pace: 1.12,
    curiosity: 0.54,
  },
  {
    name: "Yoru",
    base: "#273144",
    fin: "#b3cadd",
    ink: ["#ff8e29", "#fff4e0"],
    veil: 0.75,
    pace: 1.15,
    curiosity: 0.85,
  },
  {
    name: "Shiro",
    base: "#fff8e5",
    fin: "#fffbee",
    ink: ["#272b37", "#151c27"],
    veil: 0.96,
    pace: 0.87,
    curiosity: 0.38,
  },
  {
    name: "Momo",
    base: "#fff4dc",
    fin: "#ffddd0",
    ink: ["#fa3e22", "#ec542c"],
    veil: 0.14,
    pace: 1.24,
    curiosity: 1,
  },
  {
    name: "Akane",
    base: "#ed4819",
    fin: "#ffb27b",
    ink: ["#fff8ed", "#f7b936"],
    veil: 0.55,
    pace: 1.16,
    curiosity: 0.67,
  },
  {
    name: "Yuki",
    base: "#f2f9ff",
    fin: "#e3f5ff",
    ink: ["#8faac3", "#c0cedc"],
    veil: 0.88,
    pace: 0.74,
    curiosity: 0.36,
  },
  {
    name: "Kiku",
    base: "#ffdd7f",
    fin: "#fff1ca",
    ink: ["#282235", "#fff3cd"],
    veil: 0.07,
    pace: 1.22,
    curiosity: 0.95,
  },
  {
    name: "Pip",
    base: "#ffb430",
    fin: "#ffe096",
    ink: ["#f46521", "#fff2b7"],
    veil: 0.15,
    pace: 1.46,
    curiosity: 0.42,
  },
  {
    name: "Yuzu",
    base: "#fff5dc",
    fin: "#fff7df",
    ink: ["#ed451d", "#ff752b"],
    veil: 0.33,
    pace: 1.58,
    curiosity: 0.58,
  },
  {
    name: "Nori",
    base: "#39435a",
    fin: "#bacbd1",
    ink: ["#f3e9cc", "#ff9436"],
    veil: 0.18,
    pace: 1.36,
    curiosity: 0.28,
  },
];

export const maxKoi = 24;
const extraNames = [
  "Aoi",
  "Kin",
  "Ume",
  "Rin",
  "Sora",
  "Natsu",
  "Kiri",
  "Haru",
  "Tsuki",
  "Mugi",
  "Asa",
  "Tama",
];
export function spawnKoi(
  width: number,
  height: number,
  scale: number,
  count: number,
) {
  const positions = [
    [0.32, 0.27, 0.4],
    [0.64, 0.65, -2.2],
    [0.53, 0.42, -1.06],
    [0.23, 0.61, 1.19],
    [0.75, 0.29, 0.21],
    [0.47, 0.77, -0.2],
    [0.8, 0.52, 1.57],
    [0.44, 0.18, 2.85],
    [0.69, 0.83, -2.9],
    [0.17, 0.41, -1.28],
    [0.84, 0.73, 2.32],
    [0.55, 0.16, 0.62],
  ];
  const order = [0, 1, 9, 2, 3, 10, 4, 5, 6, 7, 8, 11];
  return Array.from({ length: count }, (_, slot): Koi => {
    const i = order[slot] ?? slot;
    const [u, v, angle] = positions[i] ?? [
      0.1 + 0.8 * ((i * 0.618) % 1),
      0.1 + 0.8 * ((i * 0.379) % 1),
      i * 2.4,
    ];
    const rand = seeded(983 + i * 275);
    const { name, base, fin, ink, veil, pace, curiosity } =
      breeds[i % breeds.length];
    const length =
      (i >= 12
        ? 62 + ((i * 43) % 78)
        : i >= 9
          ? [61, 49, 72][i - 9]
          : i < 3
            ? 155
            : 101 + rand() * 34) * scale;
    const x = width * u,
      y = height * v;
    const spots: Mark[] = [];
    if (i !== 1 && i !== 7)
      spots.push({
        joint: 2,
        offset: 0,
        radius: i === 5 ? 0.076 : 0.058,
        color: ink[0],
      });
    // Markings are anchored to joints, so the pattern follows the body through a turn.
    if (i !== 5) {
      for (let j = 0; j < 7; j++) {
        const joint = 4 + Math.floor(j * 1.43);
        spots.push({
          joint,
          offset: profile[joint] * (rand() - 0.5) * 1.55,
          radius: (0.38 + rand() * 0.63) * profile[joint],
          color: ink[(j + i) % 3 === 0 ? 1 : 0],
        });
      }
    }
    const spine = profile.map((_, j) => ({
      x: x - (Math.cos(angle) * length * j) / 18,
      y: y - (Math.sin(angle) * length * j) / 18,
    }));
    return {
      x,
      y,
      name: extraNames[i - 12] ?? name,
      angle,
      length,
      fin,
      veil,
      pace,
      curiosity,
      depth: 0.12,
      eaten: 0,
      startle: 0,
      escape: 0,
      phase: rand() * tau,
      rhythm: i * 2.39996,
      turnRate: 0,
      effort: 0.45,
      speed: scale * (18 + rand() * 17),
      color: base,
      spots,
      spine,
    };
  });
}

const clamp = (v: number, limit: number) =>
  Math.max(-limit, Math.min(limit, v));
const shortest = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));
export function swim(
  fish: Koi,
  school: Koi[],
  width: number,
  height: number,
  target: Point | undefined,
  dt: number,
  time: number,
) {
  const length = fish.length;
  const margin = Math.min(length * 0.32, width * 0.11, height * 0.11);
  const edge = (value: number, bound: number) =>
    Math.max(0, 1 - value / margin) - Math.max(0, 1 - (bound - value) / margin);
  // Independent bouts of propulsion alternate with gliding and slow foraging.
  const rhythm = time * fish.pace + fish.rhythm;
  const stroke = Math.max(
    0,
    Math.cos(rhythm * 1.74 + 0.9 * Math.sin(rhythm * 0.57)),
  );
  const cruise = 0.5 + 0.5 * Math.sin(0.49 * rhythm + fish.rhythm);
  let speed =
    length *
    (0.07 + 0.18 * cruise + stroke * (0.15 + 0.18 * cruise)) *
    fish.pace;
  const wander =
    0.42 * Math.sin(0.67 * rhythm) +
    0.23 * Math.cos(1.32 * rhythm + fish.rhythm);
  let dx = Math.cos(fish.angle + wander);
  let dy = Math.sin(fish.angle + wander);
  fish.startle = Math.max(0, fish.startle - dt);
  fish.eaten = Math.max(0, fish.eaten - dt);
  const startled = fish.startle > 0;
  if (startled) {
    dx = Math.cos(fish.escape);
    dy = Math.sin(fish.escape);
    speed = length * (0.38 + fish.startle * 1.94);
  } else if (target) {
    const x = target.x - fish.x,
      y = target.y - fish.y,
      d = Math.hypot(x, y) || 1;
    dx = x / d;
    dy = y / d;
    speed = Math.min(length * (1 + fish.pace * 0.42), d * 1.65);
  } else if (fish.eaten > 0) {
    speed *= 0.38;
  } else {
    // Occasionally forage in a sheltered corner. Let the fish peel away
    // on its own heading as soon as it reaches the shallows.
    const cycle = time * 0.018 + fish.rhythm * 0.32;
    const visit = cycle % 1;
    // Pause between excursions, holding position with small fin beats.
    // Food, nearby gestures and startle responses override this lull.
    const shaded =
      fish.x < width * 0.26 ||
      fish.x > width * 0.74 ||
      fish.y < height * 0.19 ||
      fish.y > height * 0.8;
    if (shaded && visit > 0.29 && visit < 0.55) speed *= 0.35;
    if (visit > 0.35 && visit < 0.51) {
      const rest = Math.sin(((visit - 0.35) * Math.PI) / 0.16) ** 2;
      speed *= 1 - rest * 0.94;
      dx += (Math.cos(fish.angle) - dx) * rest;
      dy += (Math.sin(fish.angle) - dy) * rest;
    }
    if (visit < 0.29) {
      const corner = Math.floor(cycle + fish.rhythm) % 4;
      const x = (corner % 2 ? width - margin : margin) - fish.x;
      const y = (corner < 2 ? margin : height - margin) - fish.y;
      const d = Math.hypot(x, y) || 1;
      const interest =
        Math.sin((Math.PI * visit) / 0.29) * Math.min(1, d / length) * 1.65;
      dx += (x / d) * interest;
      dy += (y / d) * interest;
      speed += length * interest * 0.12;
    }
  }
  for (const other of school) {
    if (other === fish) continue;
    const x = fish.x - other.x,
      y = fish.y - other.y,
      d = Math.hypot(x, y) || 1;
    const space = (length + other.length) * 0.5;
    // Neighbours affect personal space only. Each koi keeps its own heading.
    if (d > space * 2) continue;
    const avoid = Math.max(0, 1 - d / (space * (target ? 0.4 : 0.64)));
    dx += (x / d) * avoid * 1.8;
    dy += (y / d) * avoid * 1.8;
    // Look ahead along the path, yielding to the body as well as the head.
    const ahead = Math.min(length * 0.32, fish.speed * 0.46);
    for (const j of [3, 8, 12]) {
      const middle = other.spine[j];
      const sx = fish.x + Math.cos(fish.angle) * ahead - middle.x,
        sy = fish.y + Math.sin(fish.angle) * ahead - middle.y,
        separation = Math.hypot(sx, sy) || 1;
      const push = Math.max(
        0,
        1 - separation / (space * (j === 12 ? 0.26 : 0.38)),
      );
      dx += (sx / separation) * push;
      dy += (sy / separation) * push;
      if (!startled && !target) speed *= 1 - 0.52 * push;
    }
  }
  const edgeForce = target && !startled ? 0.74 : 3.15;
  const look = Math.min(margin * 0.65, fish.speed * 0.23);
  dx += edge(fish.x + Math.cos(fish.angle) * look, width) * edgeForce;
  dy += edge(fish.y + Math.sin(fish.angle) * look, height) * edgeForce;
  const turn = shortest(Math.atan2(dy, dx) - fish.angle);
  const limit = startled ? 6.7 : target ? 3.72 : 1.45;
  const desired = clamp(turn * (startled ? 10 : target ? 4 : 1.6), limit);
  fish.turnRate +=
    (desired - fish.turnRate) *
    (1 - Math.exp(-dt * (startled ? 15 : target ? 8 : 4)));
  fish.angle += fish.turnRate * dt;
  // Slow for tight turns, then accelerate with a kick of the tail.
  speed *= 1 - 0.73 * Math.min(1, Math.abs(turn) / 1.65);
  const effort = Math.min(
    1,
    Math.max(0, ((speed - fish.speed) * 3) / length) +
      (speed * 0.52) / length +
      Math.abs(fish.turnRate) * 0.18,
  );
  fish.effort += (effort - fish.effort) * (1 - Math.exp(-dt * 6));
  const response = startled ? 7 : target || speed > fish.speed ? 3.4 : 1.6;
  fish.speed += (speed - fish.speed) * (1 - Math.exp(-dt * response));
  fish.phase += dt * (1.9 + fish.effort * 5 + (fish.speed / length) * 3.7);
  const heading = fish.angle + Math.sin(fish.phase) * 0.055 * fish.effort;
  fish.x = Math.max(
    0,
    Math.min(width, fish.x + dt * fish.speed * Math.cos(heading)),
  );
  fish.y = Math.max(
    0,
    Math.min(height, fish.y + dt * fish.speed * Math.sin(heading)),
  );
  const depth = startled
    ? 1
    : target || fish.eaten
      ? 0
      : Math.max(
          0,
          0.27 +
            0.26 * Math.cos(rhythm * 0.34) -
            0.31 * Math.max(0, Math.sin(rhythm * 0.19)) ** 12,
        );
  fish.depth +=
    (depth - fish.depth) * (1 - Math.exp(-dt * (startled ? 4 : 1.4)));
  fish.spine[0].x = fish.x;
  fish.spine[0].y = fish.y;
  let facing = fish.angle;
  for (let j = 1; j < profile.length; j++) {
    const prev = fish.spine[j - 1],
      p = fish.spine[j],
      s = j / profile.length;
    const tangent = Math.atan2(prev.y - p.y, prev.x - p.x);
    const wave =
      fish.angle +
      -fish.turnRate * s * 0.29 +
      (0.23 + fish.effort * 0.66) * s * s * Math.sin(fish.phase - s * 4.9);
    const follow = tangent + shortest(wave - tangent) * (1 - Math.exp(-dt * 9));
    facing += clamp(shortest(follow - facing), 0.18 + s * 0.14);
    p.x = prev.x - (length / 18) * Math.cos(facing);
    p.y = prev.y - (length / 18) * Math.sin(facing);
  }
}
