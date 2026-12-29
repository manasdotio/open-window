import {
  grain,
  haze,
  oval,
  seeded,
  stroke,
  tau,
  wash,
  type Brush,
} from "./landscape";
import { layout } from "./greenhouseState";
import { leaf } from "./greenhouseArt";

// Painted only when the view, weather or lighting changes.
export function paintHouse(
  c: Brush,
  w: number,
  h: number,
  period: string,
  season: number,
  rain: boolean,
  snow: boolean,
) {
  const rand = seeded(710);
  const { width, upper, bottom, double } = layout(w, h);
  const night = period === "Cozy night",
    sunset = period === "Golden hour",
    morning = period === "Morning light";
  const s = Math.max(0.55, Math.min(w / 1070, h / 690)),
    roof = Math.min(upper * 0.36, h * 0.24);
  const horizon = upper * 0.69;
  const sky = night
    ? ["#161c48", "#59628d", "#d7a1ac"]
    : rain || snow
      ? ["#638c9d", "#adc3bd", "#ffe4c0"]
      : sunset
        ? ["#887b77", "#ecb679", "#fae0ad"]
        : morning
          ? ["#648784", "#daddc5", "#ffedc4"]
          : ["#648389", "#bfcac2", "#fcf1d4"];
  wash(c, w, horizon, ...sky);
  const sx = w * 0.69,
    sy = horizon * 0.7;
  haze(c, sx, sy, s * 215, night ? "#fefad045" : "#fff9bcbd");
  oval(c, sx, sy, 32 * s, 32 * s, night ? "#fff9d5" : "#fffbd2");
  if (night) {
    for (let i = 0; i < 210; i++)
      oval(c, rand() * w, rand() * horizon, rand() * 1.6, 1, "#fffadebf");
  } else {
    for (let k = 0; k < 14; k++) {
      const x = rand() * w,
        y = horizon * (0.21 + rand() * 0.66);
      for (let j = 0; j < 32; j++) {
        const u = rand() - 0.5;
        oval(
          c,
          x + u * 260 * s,
          y - rand() * s * 28 * (1 - Math.abs(u) * 2),
          rand() * 45 * s,
          rand() * 19 * s,
          "#fffbe62b",
        );
      }
    }
  }
  // Mist between layers of hills and soft tree crowns.
  const fall = season === 2;
  const colors = night
    ? ["#66658a", "#474f73", "#303d55", "#183644"]
    : fall
      ? ["#b49787", "#ab8863", "#ad7748", "#73422e"]
      : ["#87a29b", "#557b77", "#3b615b", "#26443d"];
  for (let k = 0; k < 4; k++) {
    const ridge = (x: number) =>
      horizon *
      (0.78 +
        0.16 * k +
        0.12 * Math.sin((x / w) * 7 + k * 1.3) +
        0.06 * Math.sin((x / w) * 17 + k * 3.7) +
        0.015 * Math.sin((x / w) * 62));
    c.fillStyle = colors[k];
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x < w + 4; x += 3) c.lineTo(x, ridge(x));
    c.lineTo(w, h);
    c.fill();
    // Layered conifers fading into the air over the valley.
    for (let i = 0; i < 260; i++) {
      const x = rand() * w,
        y = ridge(x) + s * 6;
      const height = s * (0.18 + k * 0.46) * (9 + rand() ** 2 * 64);
      const radius = height * (0.075 + rand() * 0.115);
      c.beginPath();
      c.moveTo(x, y - height);
      for (let j = 0; j < 32; j++) {
        const f = j / 32;
        c.lineTo(
          x - f * radius * (0.55 + rand() * 0.9),
          y - height + height * f,
        );
      }
      c.lineTo(x, y);
      for (let j = 32; j >= 0; j--) {
        const f = j / 32;
        c.lineTo(
          x + f * radius * (0.5 + rand() * 0.9),
          y - height + height * f,
        );
      }
      c.fillStyle = colors[k];
      c.fill();
    }
    if (k < 3) {
      const fog = c.createLinearGradient(0, horizon * 0.56, 0, horizon * 1.22);
      fog.addColorStop(0, "transparent");
      fog.addColorStop(
        1,
        night ? "#7983946b" : snow ? "#eeeef2d0" : "#ede3cda6",
      );
      c.fillStyle = fog;
      c.fillRect(0, 0, w, h);
    }
  }
  const mist = c.createLinearGradient(0, horizon * 0.9, 0, upper);
  mist.addColorStop(0, "transparent");
  mist.addColorStop(1, night ? "#071a28" : "#193b31");
  c.fillStyle = mist;
  c.fillRect(0, 0, w, h);
  // Defocus only the landscape behind the glass.
  c.save();
  c.filter = "blur(" + Math.max(1, 2.2 * s) + "px)";
  c.drawImage(c.canvas, -3, -3, w + 6, h + 6);
  c.restore();
  if (sunset || rain || snow) {
    c.fillStyle = sunset ? "#ed913a2a" : "#748da654";
    c.fillRect(0, 0, w, h);
  }
  // Window highlights, timber glazing bars and roof.
  const pane = w / (double ? 3 : 5);
  for (let j = 0; j < (double ? 3 : 5); j++) {
    const x = j * pane;
    c.save();
    c.beginPath();
    c.rect(x, 0, pane, h);
    c.clip();
    for (const off of [0, 1]) {
      c.fillStyle = night ? "#fffada08" : "#ffffdf0d";
      const left = x + pane * (0.58 + off * 0.39),
        size = pane * (off ? 0.08 : 0.31);
      c.beginPath();
      c.moveTo(left, roof);
      c.lineTo(left + size, roof);
      c.lineTo(left + size - h * 0.44, h);
      c.lineTo(left - h * 0.44, h);
      c.fill();
    }
    c.restore();
  }
  function beam(x: number, y: number, X: number, Y: number, thick: number) {
    const horizontal = y === Y;
    stroke(c, x, y, X, Y, thick + 2 * s, "#181f1c");
    stroke(c, x, y, X, Y, thick, night ? "#23262a" : "#303e39");
    const dx = horizontal ? 0 : -thick * 0.3,
      dy = horizontal ? -thick * 0.3 : 0;
    stroke(
      c,
      x + dx,
      y + dy,
      X + dx,
      Y + dy,
      thick * 0.085,
      night ? "#875b33" : "#a49b78",
    );
    stroke(c, x - dx, y - dy, X - dx, Y - dy, thick * 0.15, "#131f1c");
  }
  for (let j = 0; j <= (double ? 3 : 5); j++) {
    const x = pane * j;
    beam(x, roof, x, h, s * 10);
    beam(x, roof, x + (x - w / 2) * 0.56, -10, s * 12);
    for (const dir of [-1, 1]) {
      c.beginPath();
      c.moveTo(x, roof + pane * 0.49);
      c.quadraticCurveTo(x, roof + 9, x + dir * pane * 0.49, roof + 7);
      c.strokeStyle = night ? "#202820" : "#303e39";
      c.lineWidth = 2.5 * s;
      c.stroke();
    }
  }
  beam(0, roof, w, roof, 13 * s);
  beam(0, upper - width * 0.46, w, upper - width * 0.46, 12 * s);
  if (!night) haze(c, sx, sy, s * 245, "#fff2b874");
  if (!night && !rain && !snow) {
    for (let i = 0; i < 14; i++) {
      const x = sx + rand() * w * 0.15 - w * 0.08;
      const d = h * (0.01 + rand() * 0.12);
      c.save();
      c.transform(1, 0, -0.43, 1, sy * 0.43, 0);
      const rays = c.createLinearGradient(x, 0, x - d, 0);
      rays.addColorStop(0, "transparent");
      rays.addColorStop(0.5, "#fff3bf10");
      rays.addColorStop(1, "transparent");
      c.fillStyle = rays;
      c.fillRect(x - d, 0, d, h);
      c.restore();
    }
    haze(c, sx, sy, w * 0.42, "#fff1bcad");
  }
  if (night || sunset) {
    const wire = (u: number) =>
      s * 19 + roof * (0.36 + 0.8 * Math.abs(Math.sin(u * tau)));
    c.beginPath();
    for (let i = 0; i <= 200; i++) c.lineTo((w * i) / 200, wire(i / 200));
    c.strokeStyle = "#493029";
    c.lineWidth = 2 * s;
    c.stroke();
    const bulbs = double ? 9 : 16;
    for (let i = 0; i < bulbs; i++) {
      const u = (i + 0.5) / bulbs,
        x = w * u,
        y = wire(u);
      stroke(c, x, y, x, y + 10 * s, 4 * s, "#553e26");
      haze(
        c,
        x,
        y + 15 * s,
        (night ? 66 : 25) * s,
        night ? "#ffae2bca" : "#ffce5ba3",
      );
      oval(c, x, y + 15 * s, 3 * s, 5 * s, "#ffcd85");
      oval(c, x, y + 14 * s, 2 * s, 3 * s, "#fffdeb");
    }
  }
  // Fine climbing vines around the edges of the roof.

  for (const dir of [1, -1]) {
    c.save();
    if (dir === -1) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    for (let j = 0; j < 52; j++) {
      const x = rand() ** 1.45 * w * (dir === 1 ? 0.38 : 0.29);
      const len = roof * (0.12 + rand() ** 2 * 1.97) * (1 - x / (w * 0.47));
      const bend = rand() * 25 * s;
      for (let y = -15; y < len; y += 16 * s) {
        const u = x + Math.sin(y * 0.024) * bend;
        stroke(
          c,
          u,
          y,
          u + Math.sin(y * 0.024 + 1) * 3,
          y + 16 * s,
          1 * s,
          "#293529",
        );
        for (const side of [-1, 1]) {
          const len = (12 + rand() * 29) * s;
          leaf(
            c,
            u,
            y,
            side * (1.55 + rand() * 1.45),
            len,
            len * 0.52,
            night ? "#112f37" : "#0b251e",
            night ? "#60805c" : j % 2 ? "#687543" : "#396044",
          );
        }
      }
    }
    for (let j = 0; j < 95; j++) {
      const x = rand() * w * 0.12,
        y = upper + width * 0.1 - rand() * h * 0.25 * (1 - x / (w * 0.12));
      const size = (32 + rand() * 126) * s;
      leaf(
        c,
        x,
        y,
        rand() * 2 - 1,
        size,
        size * 0.22,
        night ? "#102433" : "#0a382f",
        night ? "#325454" : j % 2 ? "#446347" : "#68804b",
      );
    }
    c.restore();
  }
  if (double) {
    // Layered foliage outside the lower panes.
    for (let i = 0; i < 480; i++) {
      const x = rand() * w;
      const y =
        upper +
        (bottom - upper) * (0.28 + rand() * 0.8 + 0.13 * Math.sin(x * 0.024));
      const r = (12 + rand() * 28) * s;
      oval(c, x, y, r, r * 0.92, night ? "#122b4336" : "#14362a23");
      oval(
        c,
        x,
        y - r * 0.45,
        r * 0.85,
        r * 0.55,
        night ? "#9fb6da14" : "#d5ee7624",
      );
    }
    for (let i = 0; i < 370; i++) {
      const x = rand() * w,
        y = bottom - rand() * (bottom - upper) * 0.66;
      oval(
        c,
        x,
        y,
        rand() * 5 * s,
        rand() * 4 * s,
        night ? "#ffe1a08c" : "#ffefb970",
      );
    }
    for (let j = 0; j <= 3; j++)
      beam(pane * j, upper, pane * j, bottom, 15 * s);
    for (const dir of [1, -1]) {
      for (let j = 0; j < 100; j++) {
        const x = rand() * w * 0.2;
        leaf(
          c,
          dir === 1 ? x : w - x,
          bottom - (1 - x / (w * 0.2)) * rand() * (bottom - upper) * 0.5,
          rand() * 2 - 1,
          (42 + rand() * 88) * s,
          45 * s,
          "#143633",
          night ? "#386053" : "#86aa55",
        );
      }
    }
  }
  // The bench front continues below the controls.
  washBench(bottom);
  if (double) washBench(upper, true);
  function washBench(y: number, shelf = false) {
    const top = y - width * 0.19,
      lip = y + width * 0.06;
    c.save();
    c.translate(0, top);
    const depth = lip - top;
    wash(
      c,
      w,
      depth,
      night ? "#553128" : "#694533",
      night ? "#a3613c" : "#b28860",
      night ? "#874427" : "#875637",
    );
    for (let j = 0; j < 430; j++) {
      const x = rand() * w,
        len = rand() * w * 0.24,
        u = rand() * depth;
      stroke(
        c,
        x,
        u,
        x + len,
        u,
        rand() * 2,
        j % 2 ? "#ffe8ab32" : "#703c281e",
      );
    }
    for (let j = 1; j < 4; j++)
      stroke(c, 0, (depth * j) / 4, w, (depth * j) / 4, 2, "#55292165");
    c.translate(0, depth);
    const face = shelf ? 16 : h;
    wash(c, w, face, "#693f29", "#40271b", "#251c19");
    for (let j = 0; j < 400; j++) {
      const x = rand() * w,
        u = rand() * (shelf ? 16 : h - lip);
      stroke(
        c,
        x,
        u,
        x + rand() * 240,
        u,
        rand() * 4,
        j % 2 ? "#eda95f19" : "#1b13092b",
      );
    }
    stroke(c, 0, 0, w, 0, 2, "#e0b582");
    stroke(c, 0, 13, w, 13, 4, "#4e261d94");
    c.restore();
  }
  for (const dir of [-1, 1]) {
    const x = dir === 1 ? 0 : w;
    for (let j = 0; j < 170; j++) {
      const u = rand() * w * 0.22;
      const y = h - h * rand() * 0.2 * (1 - u / (w * 0.32));
      leaf(
        c,
        x + dir * u,
        y,
        rand() * 2 - 1,
        rand() * 100 * s,
        18 * s,
        "#163125",
        night ? "#436154" : "#405735",
      );
    }
  }
  for (const row of double ? [upper, bottom] : [bottom]) {
    const shade = c.createLinearGradient(
      0,
      row - width * 0.2,
      0,
      row + width * 0.06,
    );
    shade.addColorStop(0, "#210f089c");
    shade.addColorStop(0.4, "#210f0800");
    shade.addColorStop(1, "#210f084d");
    c.fillStyle = shade;
    c.fillRect(0, row - width * 0.2, w, width * 0.26);
    for (let j = 0; j < 6; j++) {
      const x = j * pane;
      c.beginPath();
      c.moveTo(x, row - width * 0.19);
      c.lineTo(x - width * 0.32, row + width * 0.06);
      c.lineTo(x - width * 0.16, row + width * 0.06);
      c.lineTo(x + width * 0.065, row - width * 0.19);
      c.fillStyle = "#201d1755";
      c.fill();
    }
  }
  grain(c, c.canvas.width, c.canvas.height, 8);
}
