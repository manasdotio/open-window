import { layer, oval, seeded } from "./pondArt";
type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;

// The outer veins fork as the circumference grows. Shorter cross-veins
// join them at uneven intervals, leaving the centre almost smooth.
function plate(c: Brush, r: number, seed: number, rand: () => number) {
  const rim = new Path2D();
  for (let i = 0; i < 220; i++) {
    const t = (tau * i) / 220;
    const radius =
      r *
      (0.98 +
        0.014 * Math.sin(t * 5 + seed) +
        0.009 * Math.cos(t * 13) +
        0.004 * Math.cos(t * 36));
    rim.lineTo(radius * Math.cos(t), radius * Math.sin(t));
  }
  rim.closePath();
  const lip = c.createLinearGradient(-r, -r, r * 0.28, r);
  lip.addColorStop(0, "#edf48c");
  lip.addColorStop(0.36, "#b0cf58");
  lip.addColorStop(0.75, "#d67158");
  lip.addColorStop(1, "#f19a72");
  c.lineWidth = r * 0.057;
  c.strokeStyle = lip;
  c.stroke(rim);
  const g = c.createRadialGradient(-r * 0.27, -r * 0.37, r * 0.05, 0, 0, r);
  g.addColorStop(0, seed % 2 ? "#94c456" : "#85bf61");
  g.addColorStop(0.67, seed % 2 ? "#609b43" : "#52994d");
  g.addColorStop(0.93, "#34723d");
  g.addColorStop(1, "#285833");
  c.fillStyle = g;
  c.fill(rim);
  c.save();
  c.clip(rim);
  const sectors = 14 + (seed % 3);
  for (let j = 0; j < sectors; j++) {
    c.save();
    c.rotate((tau * j) / sectors);
    const span = tau / sectors;
    const point = (t: number, a: number) =>
      [Math.cos(a) * t * r, Math.sin(a) * t * r] as const;
    for (let k = 0; k < 10; k++) {
      const n = k < 2 ? 1 : k < 5 ? 2 : 4;
      const t = (k + 0.38) * 0.096;
      for (let m = 0; m < n; m++) {
        const a = (m * span) / n,
          b = ((m + 1) * span) / n;
        const jitter = rand() * 0.04;
        c.beginPath();
        c.moveTo(...point(t, a));
        c.quadraticCurveTo(...point(t + jitter, (a + b) * 0.5), ...point(t, b));
        c.lineTo(...point(t + 0.096, b));
        c.quadraticCurveTo(
          ...point(t + 0.096 + jitter, (a + b) * 0.5),
          ...point(t + 0.096, a),
        );
        c.closePath();
        c.fillStyle = rand() > 0.5 ? "#eaff8b18" : "#0f59251c";
        c.fill();
        c.strokeStyle = "#184c2f47";
        c.lineWidth = r * 0.006;
        c.stroke();
      }
    }
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(r * 0.64, r * 0.015, r, 0);
    c.lineWidth = r * 0.017;
    c.strokeStyle = "#194e2ea6";
    c.stroke();
    c.translate(0, -r * 0.009);
    c.lineWidth = r * 0.006;
    c.strokeStyle = "#defb8c70";
    c.stroke();
    c.restore();
  }
  for (let i = 0; i < r * 11; i++) {
    const a = rand() * tau,
      d = Math.sqrt(rand()) * r;
    oval(
      c,
      d * Math.cos(a),
      d * Math.sin(a),
      rand() * 1.5,
      rand(),
      i % 3 ? "#f2ff921c" : "#12351429",
    );
  }
  oval(c, 0, 0, r * 0.035, r * 0.035, "#305e2c");
  for (let i = 0; i < 5; i++) {
    const a = rand() * tau,
      d = rand() * r * 0.83,
      x = d * Math.cos(a),
      y = d * Math.sin(a),
      b = r * (0.012 + rand() ** 3 * 0.061);
    oval(c, x, y + b * 0.24, b, b * 0.79, "#143a3c99");
    oval(c, x, y, b * 0.9, b * 0.74, "#d3faff99");
    oval(c, x - b * 0.24, y - b * 0.28, b * 0.4, b * 0.21, "#fffef5");
  }
  c.restore();
}

function flower(c: Brush, r: number, tone: string, rand: () => number) {
  c.shadowColor = "#56213e44";
  c.shadowBlur = r * 0.19;
  c.shadowOffsetY = r * 0.07;
  for (let row = 0; row < 3; row++) {
    const count = 10 - row * 2;
    for (let j = 0; j < count; j++) {
      c.rotate(tau / count);
      const l = r * (1 - row * 0.245) * (0.92 + rand() * 0.16);
      const g = c.createLinearGradient(0, 0, 0, -l);
      g.addColorStop(0, "#ffa838");
      g.addColorStop(0.38, "#fff7ce");
      g.addColorStop(0.9, tone);
      g.addColorStop(1, "#fffeee");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(-0.22 * l, -0.29 * l, -0.29 * l, -0.64 * l, 0, -l);
      c.bezierCurveTo(0.31 * l, -0.65 * l, 0.24 * l, -0.3 * l, 0, 0);
      c.fill();
    }
    c.shadowOffsetY = 1;
    c.shadowBlur = 2;
    c.rotate(0.35);
  }
  c.shadowColor = "transparent";
  oval(c, 0, 0, r * 0.235, r * 0.235, "#ffb533");
  for (let j = 0; j < 19; j++) {
    c.rotate(tau / 19);
    oval(c, 0, r * 0.205, r * 0.031, r * 0.065, "#ffed83");
  }
  oval(c, 0, 0, r * 0.102, r * 0.102, "#955131");
}

export function skyLilies(w: number, h: number) {
  const portrait = w < h,
    rand = seeded(655);
  const pads = (
    portrait
      ? [
          [0.025, 0.2, 0.18],
          [0.265, 0.325, 0.079],
          [0.94, 0.11, 0.24],
          [1, 0.67, 0.19],
          [0.09, 0.87, 0.235],
          [0.82, 0.93, 0.092],
          [0.38, 0.59, 0.085],
        ]
      : [
          [0.105, 0.092, 0.227],
          [0.041, 0.623, 0.166],
          [0.25, 0.996, 0.218],
          [0.291, 0.528, 0.069],
          [0.466, 0.683, 0.099],
          [0.98, 0.114, 0.171],
          [0.994, 0.819, 0.172],
        ]
  ).map(([u, v, size], i) => {
    const r = Math.min(w, h) * size;
    const side = Math.ceil(3.5 * r * 1.4);
    const c = layer(side, side);
    c.translate(side / 2, side / 2);
    c.scale(1.4, 1.4);
    const phase = rand() * tau;
    for (let n = 0; n < 6; n++) {
      const base = rand() * tau;
      for (let j = 0; j < 22; j++) {
        const a = base + rand() * 0.52,
          d = r * (1 + rand() ** 2 * 0.39);
        const x = Math.cos(a) * d,
          y = Math.sin(a) * d;
        const b = ((0.6 + rand() * 3) * Math.min(w, h)) / 630;
        oval(c, x, y + b * 0.53, b * 1.2, b, "#16494783", a);
        oval(c, x, y, b * 1.12, b, ["#b6d852", "#8fc649", "#79ad48"][j % 3], a);
        oval(c, x - b * 0.25, y - b * 0.42, b * 0.57, b * 0.35, "#edff9980", a);
      }
    }
    c.shadowColor = "#072e469e";
    c.shadowOffsetY = r * 0.17;
    c.shadowOffsetX = r * 0.07;
    c.shadowBlur = r * 0.16;
    oval(c, 0, 0, r, r, "#25572f");
    c.shadowColor = "transparent";
    plate(c, r, i, rand);
    const angle = (
      portrait
        ? [0.72, 2.65, 2.27, 3.57, -0.94, 3.65, -1.75]
        : [0.76, 0.27, -1.67, 2.22, -2.06, 2.27, 3.6]
    )[i];
    if (i !== 3 || portrait) {
      c.translate(r * Math.cos(angle), r * Math.sin(angle));
      c.rotate(phase);
      flower(
        c,
        Math.min(r * 0.53, Math.min(w, h) * 0.051),
        [
          "#ff739a",
          "#a387fa",
          "#fff6dd",
          "#ff8294",
          "#c2a1fd",
          "#ff90a3",
          "#fffcf5",
        ][i],
        rand,
      );
    }
    return { x: w * u, y: h * v, phase, side: side / 1.4, image: c.canvas };
  });
  return (c: Brush, time: number) => {
    for (const p of pads) {
      const t = time * 0.32 + p.phase;
      c.save();
      c.translate(p.x + Math.sin(t) * 3, p.y + Math.cos(t * 1.29) * 2);
      c.rotate(0.022 * Math.sin(t));
      c.drawImage(p.image, -p.side / 2, -p.side / 2, p.side, p.side);
      c.restore();
    }
  };
}
