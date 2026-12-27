import {
  layer,
  oval,
  haze,
  seeded,
  grain,
  wash,
  stroke,
  palette,
  type Factory,
  type Brush,
} from "./landscape";
import { readJSON, saveStorage } from "./preferences";

export function bonsai(minutes: number, season: number) {
  const c = layer(560, 490),
    r = seeded(1222);
  // A twisting trunk and progressively longer, finer lateral branches.
  const age = minutes / (minutes + 450);
  const leafColors = [
    ["#702e38", "#c97884", "#fbcecd"],
    ["#183d2c", "#397249", "#85b760"],
    ["#792a21", "#c65322", "#f9a238"],
    ["#334844", "#779693", "#e6f1eb"],
  ][season];
  oval(c, 280, 447, 163, 20, "#09241f57");
  c.translate(280, 383);
  const pot = c.createLinearGradient(-124, 0, 123, 0);
  ["#102529", "#355960", "#305054", "#10272c"].forEach((color, i) =>
    pot.addColorStop(i / 3, color),
  );
  c.fillStyle = pot;
  c.beginPath();
  c.moveTo(-116, 0);
  c.lineTo(-91, 58);
  c.quadraticCurveTo(0, 78, 91, 58);
  c.lineTo(116, 0);
  c.fill();
  oval(c, 0, 0, 121, 29, "#476360");
  oval(c, 0, -2, 113, 23, "#392f1e");
  for (let i = 0; i < 140; i++)
    oval(
      c,
      (r() - 0.5) * 195,
      (r() - 0.5) * 21,
      5 + 9 * r(),
      3 + r() * 7,
      r() > 0.5 ? "#5d843b" : "#75924c",
    );
  const scale = 0.44 + age * 0.56;
  c.scale(scale, scale);
  c.lineCap = "round";
  function branch(
    x: number,
    y: number,
    angle: number,
    len: number,
    rad: number,
    level: number,
  ) {
    const ex = x + Math.sin(angle) * len,
      ey = y - Math.cos(angle) * len,
      curve = (r() - 0.5) * len * 0.48;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      (x + ex) * 0.5 + curve,
      (y + ey) * 0.5 + curve * 0.45,
      ex,
      ey,
    );
    c.strokeStyle = "#3a261e";
    c.lineWidth = rad;
    c.stroke();
    c.strokeStyle = "#916142";
    c.lineWidth = rad * 0.48;
    c.stroke();
    if (level > 0) {
      branch(
        ex,
        ey,
        angle * 0.39 + 0.68 + r() * 0.63,
        len * 0.68,
        rad * 0.6,
        level - 1,
      );
      branch(
        ex,
        ey,
        angle * 0.42 - 0.6 - r() * 0.7,
        len * 0.66,
        rad * 0.58,
        level - 1,
      );
    } else {
      for (let i = 0; i < 18 + Math.floor(age * 40); i++) {
        const dx = (r() + r() - 1) * 48,
          dy = (r() + r() - 1) * 22;
        oval(
          c,
          ex + dx,
          ey + dy,
          6 + 7 * r(),
          4 + 6 * r(),
          leafColors[dy > 6 ? 0 : dy < -5 ? 2 : 1],
          r() - 0.5,
        );
      }
    }
  }
  const trunk = [
    [0, 0],
    [-32, -78],
    [9, -143],
    [45, -197],
    [20, -245],
    [39, -286],
  ];
  for (let i = 1; i < trunk.length; i++) {
    const [x, y] = trunk[i - 1],
      [xx, yy] = trunk[i],
      size = (37 - i * 5) * (0.68 + age * 0.54);
    stroke(c, x, y, xx, yy, size, "#452b20");
    stroke(c, x - size * 0.22, y, xx - size * 0.22, yy, size * 0.32, "#996440");
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = trunk[i + 1];
    branch(
      x,
      y,
      (i % 2 ? -1 : 1) * (1.22 - i * 0.2),
      53 + age * 27 - i * 5,
      14 - i * 2,
      1 + Math.floor(age * 2.9),
    );
  }
  return c.canvas;
}

type Plant = { x: number; size: number; kind: number; last: number };
export const terrarium: Factory = (c, w, h, opt) => {
  const s = Math.min(w / 610, h / 765),
    rand = seeded(880);
  const bg = layer(w, h),
    world = layer(580, 630);
  wash(bg, w, h, "#0b2427", "#3b6255", "#182523");
  for (let i = 0; i < 95; i++) {
    const x = rand() * w,
      y = rand() * 0.85 * h;
    haze(bg, x, y, (20 + rand() * 120) * s, i % 2 ? "#f6e19633" : "#96cca94d");
  }
  bg.fillStyle = "#30241b";
  bg.fillRect(0, h * 0.5 + 200 * s, w, h);
  for (let i = 0; i < 300; i++) {
    const x = rand() * w,
      y = h * 0.5 + 200 * s + h * rand() * 0.45;
    stroke(bg, x, y, x + rand() * w * 0.45, y, rand() * 3, "#ad704820");
  }
  grain(bg, w, h, 9);
  const glass = new Path2D(
    "M148 48 L148 99 C148 144 26 182 26 362 Q26 565 144 585 Q290 607 436 585 Q554 565 554 362 C554 182 432 144 432 99 L432 48 Z",
  );
  world.save();
  world.clip(glass);
  world.fillStyle = "#a2e4cf18";
  world.fillRect(0, 0, 580, 600);
  world.fillStyle = "#3b261d";
  world.fillRect(0, 463, 580, 155);
  for (let i = 0; i < 2400; i++)
    oval(
      world,
      rand() * 580,
      486 + rand() * 120,
      2 + rand() * 12,
      1 + rand() * 8,
      ["#6c4931", "#201917", "#543827", "#987b59"][i % 4],
      rand() - 0.5,
    );
  oval(world, 290, 467, 245, 55, "#3e582e");
  for (let i = 0; i < 1250; i++) {
    const x = rand() * 465 - 232,
      y = (rand() - 0.5) * 90 * Math.sqrt(1 - (x / 233) ** 2);
    oval(
      world,
      290 + x,
      463 + y,
      rand() * 12,
      rand() * 9,
      y < 0 ? "#62873c" : i % 2 ? "#47622d" : "#789644",
    );
  }
  world.restore();
  const initial: Plant[] = [
    { x: 182, size: 0.68, kind: 0, last: 0 },
    { x: 302, size: 0.83, kind: 1, last: 0 },
    { x: 404, size: 0.48, kind: 2, last: 0 },
  ];
  let plants = readJSON<Plant[]>("plants", initial);
  if (!Array.isArray(plants) || !plants.length) plants = initial;
  let watering = 0,
    target = plants[0].x;
  const save = () => saveStorage("plants", JSON.stringify(plants));
  function water(x: number) {
    const p = plants.reduce((a, b) =>
      Math.abs(a.x - x) < Math.abs(b.x - x) ? a : b,
    );
    target = p.x;
    watering = 1.35;
    const elapsed = (Date.now() - p.last) / 60000;
    p.size = Math.min(1.23, p.size + 0.042 + Math.min(0.1, elapsed * 0.006));
    p.last = Date.now();
    save();
    if (p.size >= 1.23) opt.notify("In bloom");
  }
  function plant(c: Brush, p: Plant, t: number) {
    const growth =
      p.size - (p.x === target ? Math.max(0, watering - 0.3) * 0.035 : 0);
    c.save();
    c.translate(p.x, 467 + 18 * Math.sin(p.x));
    c.scale(growth, growth);
    for (let i = 0; i < 11; i++) {
      c.save();
      c.rotate((i - 5) * 0.207 + Math.sin(t * 0.82 + i) * 0.018);
      const length =
        95 +
        (1 - Math.abs(i - 5) / 6) * (p.kind === 1 ? 191 : 108) +
        24 * Math.sin(i * 4 + p.x);
      const b = p.kind === 1 ? 32 : p.kind === 0 ? 49 : 26;
      const fill = c.createLinearGradient(-b, 0, b * 0.7, -length);
      fill.addColorStop(0, "#102e25");
      fill.addColorStop(0.52, ["#31846c", "#569943", "#237657"][p.kind]);
      fill.addColorStop(1, opt.season === 2 ? "#e6ac58" : "#c3e581");
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-b, -length * 0.39, -b, -length * 0.86, 6, -length);
      c.bezierCurveTo(b, -length * 0.88, b, -length * 0.4, 0, 0);
      c.fill();
      stroke(c, 0, 0, 6, -length, 1.6, "#ebf7af99");
      if (p.kind === 1)
        for (let j = 1; j < 8; j++)
          for (const dir of [-1, 1])
            stroke(
              c,
              0,
              (-length * j) / 10,
              dir * 17,
              (-length * j) / 10 - 17,
              1,
              "#ecf2c46b",
            );
      c.restore();
    }
    if (growth > 1) {
      stroke(c, 0, 0, 0, -244, 4, "#638655");
      for (let i = 0; i < 8; i++)
        oval(
          c,
          16 * Math.cos(i * 0.785),
          -244 + 16 * Math.sin(i * 0.785),
          17,
          8,
          palette[opt.season],
          i * 0.785,
        );
      oval(c, 0, -244, 10, 10, "#ffcf65");
    }
    c.restore();
  }
  return {
    action(key) {
      if (key === "water")
        water(plants.reduce((a, b) => (a.size < b.size ? a : b)).x);
      else if (key === "seed") {
        if (plants.length >= 6) {
          opt.notify("Six plants fill this jar");
          return;
        }
        plants.push({
          x: [243, 113, 461][plants.length - 3],
          kind: plants.length % 3,
          size: 0.22,
          last: 0,
        });
        save();
      }
    },
    touch(x, y, start) {
      if (start) water((x - w * 0.5) / s + 290);
    },
    draw(t, dt) {
      if (!dt) watering = 0;
      c.drawImage(bg.canvas, 0, 0);
      c.save();
      c.translate(w / 2, h / 2);
      c.scale(s, s);
      c.translate(-290, -315);
      oval(c, 290, 584, 247, 33, "#090e0b8c");
      c.drawImage(world.canvas, 0, 0);
      c.save();
      c.clip(glass);
      for (const p of plants) plant(c, p, t);
      if (watering > 0) {
        watering -= dt;
        for (let i = 0; i < 26; i++) {
          const u = (t * 1.5 + i * 0.618) % 1;
          oval(
            c,
            290 + (target - 290) * u + Math.sin(i * 18) * u * 48,
            62 + 390 * u * u,
            2,
            5,
            "#cef7ffee",
          );
        }
      }
      const shine = c.createLinearGradient(24, 0, 552, 0);
      [
        "#d4fff870",
        "#ffffff08",
        "#92d3d808",
        "#ffffff00",
        "#e5fdff24",
        "#95f4eb0b",
        "#c7f5ef63",
      ].forEach((clr, i) => shine.addColorStop(i / 6, clr));
      c.fillStyle = shine;
      c.fillRect(0, 0, 580, 620);
      c.restore();
      c.strokeStyle = "#d4fff975";
      c.lineWidth = 4;
      c.stroke(glass);
      oval(c, 290, 48, 147, 19, "#b2e8e999");
      oval(c, 290, 48, 141, 13, "#112521bb");
      c.beginPath();
      c.moveTo(130, 172);
      c.quadraticCurveTo(54, 249, 61, 375);
      c.lineWidth = 12;
      c.strokeStyle = "#fff9dd42";
      c.stroke();
      c.restore();
    },
  };
};
