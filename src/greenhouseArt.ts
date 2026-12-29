import { oval, seeded, stroke, tau, type Brush } from "./landscape";
import { flowers, type Pot } from "./greenhouseState";

function gradient(
  c: Brush,
  x: number,
  y: number,
  xx: number,
  yy: number,
  ...colors: string[]
) {
  const g = c.createLinearGradient(x, y, xx, yy);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}
function path(c: Brush, d: string, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.fill(new Path2D(d));
}

export function leaf(
  c: Brush,
  x: number,
  y: number,
  angle: number,
  length: number,
  breadth: number,
  dark: string,
  light: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(breadth / 40, length / 100);
  path(
    c,
    "M0 0C-37 -13 -25 -78 8 -100C4 -77 42 -37 0 0",
    gradient(c, -16, 0, 16, -90, dark, light),
  );
  path(c, "M0 0C-37 -13 -25 -78 8 -100Q-3 -45 0 0", "#1a4c312e");
  path(c, "M0 0Q-4 -43 7 -97Q-2 -40 1 -1", "#e9ffb74d");
  if (breadth > 24) {
    c.lineWidth = 0.45;
    c.strokeStyle = "#f9ffdb33";
    for (let j = 1; j <= 6; j++)
      for (const sign of [-1, 1]) {
        c.beginPath();
        c.moveTo(0, -j * 10);
        c.quadraticCurveTo(
          10 * sign,
          -j * 10 - 4,
          sign * (19 - j),
          -j * 10 - 18,
        );
        c.stroke();
      }
  }
  c.restore();
}

export function flower(
  c: Brush,
  kind: number,
  x: number,
  y: number,
  r: number,
  angle = 0,
) {
  const { color, shade } = flowers[kind];
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r / 40, r / 40);
  if (kind === 1) {
    path(
      c,
      "M0 31Q-35 31 -23 -16Q-12 -38 0 -39Q27 -28 26 3Q26 30 0 31",
      gradient(c, 0, -38, 0, 31, color, shade),
    );
    path(
      c,
      "M-10 29Q-8 -13 32 -35Q41 34 -10 29",
      gradient(c, 18, -38, -4, 30, "#ffddd2", "#c15f59", shade),
    );
    path(
      c,
      "M9 30Q-42 31 -32 -37Q4 -17 9 30",
      gradient(c, -22, -36, 5, 22, color, "#d98172", shade),
    );
    path(c, "M-27 -21Q-30 -1 -20 13Q-24 -5 -23 -15", "#fff1dd99");
  } else if (kind === 3) {
    for (let j = 0; j < 9; j++) {
      const width = 7.5 - j * 0.62;
      for (const side of [-1, 1]) {
        const y = 29 - j * 8 + side * 2;
        oval(c, side * width * 0.62, y, width * 0.77, 7, shade, side * 0.55);
        oval(
          c,
          side * width * 0.91,
          y - 4,
          width * 0.64,
          4.6,
          j % 3 ? color : "#998da9",
          side * 0.5,
        );
      }
    }
    oval(c, 0, -39, 5, 8, color);
  } else {
    const count = [21, 0, 34, 0, 8, 5][kind];
    const sun = kind === 2;
    for (let j = 0; j < count; j++) {
      c.rotate(tau / count);
      const wide = kind === 5 ? 29 : kind === 4 ? 18 : sun ? 5 : 4;
      c.fillStyle = gradient(c, 0, -40, 4, -6, color, color, shade);
      c.beginPath();
      c.ellipse(0, -22, wide, 17 + 4 * Math.sin(j * 11), 0.12, 0, tau);
      c.fill();
      c.lineWidth = 0.7;
      c.strokeStyle = shade + "aa";
      c.stroke();
      stroke(c, 1, -12, 0, -28, 1.4, shade + "66");
    }
    oval(c, 0, 1, sun ? 21 : 12, sun ? 21 : 12, sun ? "#713a23" : "#eb8118");
    oval(c, 0, -2, sun ? 18 : 11, sun ? 17 : 10, sun ? "#42281c" : "#cc9437");
    const seeds = seeded(628);
    const total = sun ? 390 : 66;
    for (let j = 0; j < total; j++) {
      const dist = Math.sqrt(j / total) * (sun ? 17 : 9);
      oval(
        c,
        dist * Math.sin(j * 2.4),
        dist * Math.cos(j * 2.4) - 2,
        sun ? 0.85 : 0.55,
        sun ? 0.85 : 0.55,
        sun ? (seeds() > dist * 0.025 ? "#291917" : "#a66934") : "#fff49d",
      );
    }
  }
  c.restore();
}

const glazes = [
  ["#452719", "#a25c3a", "#d69367", "#733920"],
  ["#1e2e2c", "#465e54", "#819587", "#33453e"],
  ["#462c20", "#995335", "#c88557", "#68331f"],
  ["#615443", "#baa88d", "#e0d5bc", "#796958"],
  ["#16191a", "#394044", "#686e6f", "#252b2c"],
];

// Local drawing space is 240 by 384, with soil centered at (120, 280).
export function drawPot(c: Brush, p: Pot, fraction: number) {
  const { style, kind } = p;
  const rand = seeded(41 + style);
  c.save();
  c.translate(120, 280);
  const colors = glazes[style];
  const glaze = gradient(c, -72, 0, 76, 0, ...colors);
  const shadow = c.createRadialGradient(-18, 85, 1, -18, 85, 101);
  shadow.addColorStop(0, "#130e0ae0");
  shadow.addColorStop(1, "#160d0600");
  c.save();
  c.translate(0, 85);
  c.scale(1, 0.18);
  c.translate(0, -85);
  c.fillStyle = shadow;
  c.fillRect(-120, -16, 212, 202);
  c.restore();
  const clay = style === 0 || style === 2;
  const bowl = style === 3;
  const fine = style === 1 || style === 4;
  const height = [0.85, 1.05, 1, 0.69, 0.94][style];
  c.save();
  c.translate(0, 86 * (1 - height));
  c.scale([0.89, 0.78, 0.98, 1.02, 0.85][style], height);
  oval(c, 0, 83, clay ? 72 : 54, 8, colors[0]);
  if (clay) {
    path(c, "M-73 71L-71 81Q0 98 71 81L73 71Z", glaze);
    oval(c, 0, 71, 73, 10, colors[2]);
    oval(c, 0, 71, 70, 8, colors[0]);
  }
  const body = new Path2D(
    bowl
      ? "M-82 0Q-81 80 -42 85Q0 95 42 85Q81 80 82 0Z"
      : fine
        ? "M-65 0L-59 79Q-58 96 0 94Q58 96 59 79L65 0Z"
        : "M-68 0L-51 72Q0 86 51 72L68 0Z",
  );
  c.fillStyle = glaze;
  c.fill(body);
  c.save();
  c.clip(body);
  if (fine)
    for (let i = -18; i <= 18; i++) {
      const x = 65 * Math.sin(i * 0.083);
      stroke(c, x, 0, x * 0.91, 86, 2.2, "#071c184d");
      stroke(c, x + 1, 0, x * 0.91 + 1, 86, 0.9, "#fff4da44");
    }
  if (clay) path(c, "M-70 0V24C-45 38 42 36 70 20V0Z", "#36190776");
  const flecks = seeded(884);
  for (let i = 0; i < 1700; i++)
    oval(
      c,
      flecks() * 162 - 81,
      flecks() * 90,
      flecks() * 1.2,
      flecks() * 0.66,
      i % 2 ? "#180f0940" : "#fff4e42b",
    );
  c.fillStyle = gradient(c, 0, 0, 0, 94, "#19180960", "#19180900", "#18110a66");
  c.fillRect(-90, 0, 180, 96);
  c.restore();
  if (bowl) c.scale(1.09, 1);
  if (fine) c.scale(0.87, 1);
  if (clay) path(c, "M-75 0L-73 17C-70 33 70 33 73 17L75 0Z", glaze);
  oval(c, 0, 0, clay ? 75 : 76, 11, colors[2]);
  oval(c, 0, 0, 71, 9, colors[0]);
  oval(c, 0, 2, 68, 7, "#30241b");
  c.restore();
  c.translate(0, 86 * (1 - height));
  c.scale(fine ? 0.81 : 1, 1);

  for (let j = 0; j < 75; j++) {
    const a = rand() * tau,
      u = Math.sqrt(rand());
    oval(
      c,
      64 * u * Math.sin(a),
      6 * u * Math.cos(a),
      1 + rand() * 2,
      0.5 + rand(),
      j % 2 ? "#69523c" : "#251b13",
    );
  }
  if (kind >= 0 && fraction < 0.2) {
    const height = 25 + fraction * 280;
    stroke(c, 0, 2, 0, -height, 5, "#5d8435");
    for (const side of [-1, 1]) {
      leaf(
        c,
        0,
        -height + 5,
        side,
        38 + fraction * 77,
        32,
        "#367836",
        "#cdeb68",
      );
      if (fraction > 0)
        leaf(
          c,
          0,
          -height * 0.46,
          side * 1.38,
          26 + fraction * 66,
          22,
          "#305935",
          "#9ecc53",
        );
    }
  } else if (kind >= 0) {
    const bloom = fraction >= 1;
    const lavender = kind === 3,
      sun = kind === 2;
    const growth = 0.16 + 0.84 * Math.sqrt(fraction);
    c.scale(0.44 + 0.56 * growth, growth);
    const height = sun ? 209 : lavender ? 190 : kind === 1 ? 177 : 155;
    const stems = lavender ? 20 : sun ? 1 : kind === 1 ? 4 : 12;
    for (let j = 0; j < stems; j++) {
      const side = stems === 1 ? 0 : (j / (stems - 1) - 0.5) * 2;
      const x = side * (kind === 1 ? 55 : 86) + 9 * Math.cos(j * 24);
      const y =
        -height + Math.abs(side) * 47 + Math.sin(j * 10) * 26 + (sun ? 8 : 0);
      const width = sun ? 5 : kind === 1 ? 3 : 1.6;
      c.beginPath();
      c.moveTo(side * 31, 1);
      c.quadraticCurveTo(x * 0.6 + 8, y * 0.39, x, y);
      c.lineWidth = width;
      c.strokeStyle = "#426135";
      c.stroke();
      c.lineWidth = width * 0.38;
      c.strokeStyle = "#9aab64";
      c.stroke();
      for (let k = 0; k < (sun ? 6 : 2); k++) {
        const sign = (k + j) % 2 ? 1 : -1;
        leaf(
          c,
          side * 31 * (0.74 - k * 0.09) + x * (0.26 + k * 0.09),
          y * (0.26 + k * 0.09),
          sign *
            (sun
              ? 1.62 + 0.58 * Math.sin(k * 3.72)
              : 0.94 + 0.49 * Math.sin(j * 6 + k * 13) + k * 0.13),
          sun ? 89 - k * 5 : lavender ? 27 : 47,
          sun ? 57 : lavender ? 7 : 16,
          "#235638",
          "#828f49",
        );
      }
      if (bloom)
        flower(
          c,
          kind,
          x,
          y,
          sun
            ? 49
            : lavender
              ? 23 + rand() * 12
              : kind === 1
                ? 28
                : 12 + rand() * 11,
          side * 0.47 + Math.sin(j * 7) * 0.23,
        );
      else if (fraction > 0.45) {
        c.save();
        c.translate(x, y);
        c.rotate(side * 0.34);
        c.scale(kind === 1 ? 1 : 0.6, kind === 1 ? 1 : 0.7);
        path(
          c,
          "M0 20Q-22 10 -7 -20Q-1 -25 7 -22Q24 9 0 20",
          gradient(
            c,
            -14,
            0,
            11,
            -10,
            "#56322c",
            flowers[kind].shade,
            flowers[kind].color,
          ),
        );
        path(c, "M0 19Q12 2 6 -20Q18 9 0 19", "#fff3cd50");
        c.restore();
        leaf(c, x, y + 20, side * 0.4 - 0.32, 35, 19, "#3f6b30", "#aac856");
      }
    }
    for (let j = 0; j < 38; j++) {
      const angle = (j % 2 ? 1 : -1) * (0.12 + rand() * 1.55);
      const len =
        (35 + rand() * (lavender ? 122 : sun ? 58 : 85)) *
        (1 - 0.19 * Math.abs(angle));
      leaf(
        c,
        Math.sin(angle) * 34,
        rand() * 6,
        angle,
        len * (kind === 1 ? 1.26 : 1),
        lavender ? 5 : kind === 1 ? 19 : 16,
        j % 2 ? "#305e37" : "#1c533d",
        j % 3 ? "#708446" : "#abb670",
      );
    }
  }
  c.restore();
}

export function insect(c: Brush, id: number) {
  c.translate(32, 32);
  if (id === 0) {
    for (const side of [-1, 1]) {
      c.scale(side, 1);
      path(c, "M0 3C-48 -68 -31 4 -18 3C-39 31 -5 32 0 9", "#402a3c");
      path(c, "M-3 1Q-36 -42 -25 -7Q-23 1 -3 1", "#ff9c45");
      path(c, "M-4 6Q-23 2 -19 17Q-12 26 -4 6", "#ff7152");
      stroke(c, 0, -5, -6, -15, 1.6, "#302833");
      for (let j = 0; j < 4; j++)
        oval(c, -26 + j, -17 + j * 5, 1.5, 1.5, "#fff8dc");
    }
    oval(c, 0, 4, 3, 13, "#302833");
  } else if (id === 1) {
    for (let i = -1; i <= 1; i++)
      stroke(c, -19, i * 11, 18, i * 11, 3, "#371f21");
    oval(c, 0, -12, 11, 10, "#351c21");
    oval(c, 0, 3, 17, 18, "#d8321a");
    stroke(c, 0, -13, 0, 20, 2, "#311e25");
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        oval(c, side * (i === 1 ? 11 : 6), i * 9 - 6, 3, 3, "#361d23");
    oval(c, -9, -5, 4, 6, "#fff8de90", 0.45);
  } else {
    oval(c, -4, 15, 28, 7, "#eed083");
    oval(c, 16, 10, 10, 12, "#ffe49a");
    for (const x of [12, 21]) {
      stroke(c, x, 5, x + 2, -6, 3, "#fcd482");
      oval(c, x + 2, -6, 3, 3, "#38282c");
    }
    oval(c, -8, 1, 18, 18, "#c06438");
    c.beginPath();
    for (let i = 0; i < 120; i++)
      c.lineTo(-8 + Math.cos(i / 9) * i * 0.13, 1 + Math.sin(i / 9) * i * 0.13);
    c.lineWidth = 4;
    c.strokeStyle = "#ffc67a";
    c.stroke();
  }
}
