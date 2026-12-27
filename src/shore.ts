import { stoneArt } from "./gardenArt";
import { haze, layer, oval, seeded } from "./pondArt";

type Brush = CanvasRenderingContext2D;

// Cedar planks with long grain, knots, a damp edge and end-grain mooring posts.
function landing(c: Brush, w: number, h: number, s: number) {
  const rand = seeded(529);
  c.save();
  c.translate(w * 0.025, h * 0.82);
  c.rotate(-0.54);
  c.scale(s, s);
  c.shadowColor = "#071f1dbd";
  c.shadowBlur = 26 * s;
  c.shadowOffsetY = 21 * s;
  c.fillStyle = "#392b1b";
  c.fillRect(-240, -74, 442, 150);
  c.shadowColor = "transparent";
  for (let i = -7; i < 6; i++) {
    const x = i * 34;
    c.save();
    c.translate(x, rand() * 3 - 2);
    const g = c.createLinearGradient(0, -74, 0, 73);
    const hue = 25 + rand() * 8;
    g.addColorStop(0, "#644632");
    g.addColorStop(0.08, "hsl(" + hue + " 32% 44%)");
    g.addColorStop(0.63, "hsl(" + hue + " 32% " + (42 + rand() * 13) + "%)");
    g.addColorStop(1, "#593f2c");
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(0, -74, 32, 148, 2);
    c.fill();
    c.clip();
    const knot = rand() * 120 - 60;
    for (let j = 0; j < 46; j++) {
      const u = rand() * 32;
      c.strokeStyle = rand() < 0.6 ? "#45221233" : "#ffde9e46";
      c.lineWidth = 0.25 + rand();
      c.beginPath();
      for (let y = -75; y < 78; y += 3) {
        const bow = (u - 14) * 0.58 * Math.exp(-(((y - knot) / 15) ** 2));
        c.lineTo(u + bow + Math.sin(y * 0.09 + i * 2) * 0.76 + rand() * 0.7, y);
      }
      c.stroke();
    }
    oval(c, 14, knot, 2.4, 6.8, "#35190b55", -0.12);
    c.fillStyle = "#ffebbb61";
    c.fillRect(0, -74, 1.6, 146);
    for (const y of [-59, 59]) {
      oval(c, 16, y, 2.4, 2.4, "#3f3029");
      oval(c, 15.5, y - 0.7, 1.3, 1.3, "#a89d82");
    }
    c.restore();
  }
  for (const y of [-76, 76]) {
    c.save();
    c.translate(178, y);
    c.shadowColor = "#071818bd";
    c.shadowBlur = 8 * s;
    c.shadowOffsetY = 7 * s;
    oval(c, 0, 0, 21, 21, "#473322");
    c.shadowColor = "transparent";
    oval(c, 0, 0, 18, 18, "#b58551");
    for (let i = 1; i < 9; i++) {
      c.beginPath();
      c.ellipse(-2, 1, i * 2, i * 1.8, 0.46, 0, Math.PI * 2);
      c.strokeStyle = "#613e2585";
      c.stroke();
    }
    c.restore();
  }
  c.restore();
}

export function rockyShore(
  w: number,
  h: number,
  scale: number,
  spring: boolean,
) {
  const c = layer(w, h),
    rand = seeded(spring ? 471 : 215);
  const s = Math.min(w / 820, scale);
  const rocks = Array.from({ length: 10 }, (_, i) => stoneArt(82, i + 1).image);
  const islands = spring
    ? [
        [0.01, 0.26, 1.2],
        [0.23, 0.02, 0.79],
        [0.96, 0.63, 1],
        [0.74, 1, 0.85],
        [0.07, 0.94, 0.76],
      ]
    : [
        [0.98, 0.23, 1.2],
        [0.015, 0.45, 0.69],
        [0.63, 0.99, 0.65],
      ];
  for (const [u, v, size] of islands) {
    const x = w * u,
      y = h * v;
    haze(c, x, y, s * size * 204, "#021f2cc0");
    for (let j = 0; j < 25; j++) {
      const a = j * 2.4 + rand() * 0.65,
        d = Math.sqrt(j) * s * size * (19 + rand() * 13);
      const r = s * size * (16 + rand() * 27);
      const px = x + Math.cos(a) * d,
        py = y + Math.sin(a) * d;
      if (j > 4) c.globalAlpha = 0.44;
      else c.globalAlpha = 1;
      c.drawImage(rocks[(j + 3) % 10], px - r * 2, py - r * 2, r * 4, r * 4);
    }
    c.globalAlpha = 1;
    const r = 68 * s * size;
    c.drawImage(
      rocks[1 + Math.floor(rand() * 5)],
      x - r * 2,
      y - r * 2,
      r * 4,
      r * 4,
    );
    // Fine bank grasses and scattered seed heads.
    const slope = Math.atan2(0.5 - v, 0.5 - u);
    for (let j = 0; j < 37; j++) {
      const a = slope + ((j % 3) - 1) * 1.08 + (rand() - 0.5) * 1.2,
        l = (32 + rand() ** 1.3 * 96) * s * size;
      const px =
          x +
          (rand() - 0.5) * 18 * s -
          Math.sin(slope) * ((j % 3) - 1) * 42 * s,
        py =
          y +
          (rand() - 0.5) * 18 * s +
          Math.cos(slope) * ((j % 3) - 1) * 42 * s;
      c.save();
      c.translate(px, py);
      c.rotate(a);
      const curl = (rand() - 0.5) * l * 0.62;
      const blade = c.createLinearGradient(0, 0, l, 0);
      blade.addColorStop(0, "#1a3726");
      blade.addColorStop(
        0.7,
        spring
          ? ["#92b76c", "#526f39", "#698b52"][j % 3]
          : ["#a19439", "#788442", "#6a7737"][j % 3],
      );
      blade.addColorStop(1, "#d6db86");
      c.beginPath();
      c.moveTo(0, -1.8 * s);
      c.quadraticCurveTo(l * 0.55, -7 * s, l, curl);
      c.quadraticCurveTo(l * 0.6, 2 * s, 0, 1.5 * s);
      c.fillStyle = blade;
      c.fill();
      if (j % 9 === 0)
        oval(c, l, curl, 5 * s, 1.3 * s, "#ebd697", Math.atan2(curl, l * 0.42));
      c.restore();
    }
  }
  if (!spring) landing(c, w, h, s);
  return c.canvas;
}
