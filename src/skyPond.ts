import { skyBed } from "./skyBed";
import { layer, oval, seeded } from "./pondArt";
type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;

// Build two depths of foliage. Each canopy casts a single continuous
// silhouette, so overlapping leaves on a branch don't darken one another.
function canopy(w: number, h: number, s: number, near: boolean) {
  const rand = seeded(near ? 3927 : 231);
  const c = layer(w + 64, h + 64);
  c.translate(32, 32);
  c.fillStyle = c.strokeStyle = "#063561";
  function branch(x: number, y: number, a: number, l: number, depth: number) {
    const tx = x + Math.cos(a) * l,
      ty = y + Math.sin(a) * l;
    c.lineWidth = Math.max(0.8, l * 0.075);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      (x + tx) * 0.5 + l * 0.14,
      (y + ty) * 0.5 - l * 0.12,
      tx,
      ty,
    );
    c.stroke();
    if (depth) {
      for (const side of [-1, 1]) {
        branch(
          tx,
          ty,
          a + side * (0.27 + rand() * 0.63),
          l * (0.56 + rand() * 0.27),
          depth - 1,
        );
      }
      if (rand() < 0.7)
        branch(
          x + (tx - x) * 0.61,
          y + (ty - y) * 0.61,
          a + (rand() > 0.5 ? 1 : -1) * 1.19,
          l * 0.57,
          depth - 1,
        );
    }
    if (depth <= 1) {
      const count = depth ? 4 : 8;
      for (let i = 0; i < count; i++) {
        const u = 0.12 + (0.9 * i) / count;
        c.save();
        c.translate(
          x + (tx - x) * u + l * 0.28 * u * (1 - u),
          y + (ty - y) * u - l * 0.24 * u * (1 - u),
        );
        c.rotate(a + (i % 2 ? 1 : -1) * (0.48 + rand() * 0.98));
        const len = (25 + rand() * 42) * s,
          b = len * (0.22 + rand() * 0.22);
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(len * 0.22, -b, len * 0.58, -b * 0.63, len, -b * 0.25);
        c.bezierCurveTo(len * 0.7, b * 0.14, len * 0.45, b, 0, 0);
        c.fill();
        c.restore();
      }
    }
  }
  const arms = near
    ? [
        [0, 0.02, 0.69, 155],
        [0.26, -0.11, 1.06, 104],
        [1.03, 0.85, 3.74, 138],
        [0.78, 1.14, 4.13, 100],
        [-0.05, 0.83, -0.64, 73],
      ]
    : [
        [0.08, -0.12, 1.05, 172],
        [0.99, -0.08, 2.19, 120],
        [-0.08, 0.55, -0.39, 123],
        [1.08, 0.91, 3.5, 191],
        [0.27, 1.14, 4.57, 112],
      ];
  for (const [u, v, a, length] of arms) branch(w * u, h * v, a, length * s, 3);
  const shadow = layer(w + 64, h + 64);
  shadow.filter = "blur(" + Math.max(1.6, (near ? 3.1 : 8.6) * s) + "px)";
  shadow.drawImage(c.canvas, 0, 0);
  return shadow.canvas;
}

function flyover(c: Brush, w: number, h: number, s: number, time: number) {
  const cycle = Math.floor((time + 1) / 29);
  const u = (((time + 1) % 29) - 2) / 6.8;
  if (u < 0 || u > 1) return;
  c.save();
  c.translate(
    (cycle % 2 ? 1 - u : u) * (w + 280 * s) - 140 * s,
    h * (0.68 - 0.4 * u + 0.06 * Math.sin(u * 4)),
  );
  c.rotate(Math.atan2(-h * 0.4, (cycle % 2 ? -1 : 1) * w));
  c.scale(s, s);
  c.globalAlpha = 0.43;
  c.fillStyle = "#031936";
  c.filter = "blur(" + Math.max(1, s * 3) + "px)";
  const beat = Math.sin(time * 6.7) * Math.max(0, Math.cos(time * 1.85));
  c.beginPath();
  c.ellipse(0, 0, 29, 8, 0, 0, tau);
  c.moveTo(43, 0);
  c.lineTo(18, 5);
  c.lineTo(18, -5);
  c.closePath();
  c.moveTo(-16, 0);
  c.lineTo(-39, 9);
  c.lineTo(-36, 0);
  c.lineTo(-39, -9);
  c.closePath();
  for (const sign of [-1, 1]) {
    c.moveTo(12, sign * 4);
    c.quadraticCurveTo(15, sign * 36, -2, sign * (61 + beat * 12));
    c.lineTo(-31 - beat * 11, sign * (102 + beat * 18));
    c.quadraticCurveTo(-25, sign * 59, -16, sign * 49);
    c.quadraticCurveTo(-27, sign * 23, -11, sign * 4);
    c.closePath();
  }
  c.fill();
  c.restore();
}

export function skyPond(w: number, h: number, scale: number) {
  const s = Math.min(scale, w / 765, h / 545);
  const rand = seeded(717);
  const drawBed = skyBed(w, h, scale);
  const baseBed = drawBed;
  const rocks = [
    { x: 0.49, y: 0.57, rx: 0.046, ry: 0.026, tone: 0 },
    { x: 0.56, y: 0.60, rx: 0.031, ry: 0.019, tone: 1 },
    { x: 0.64, y: 0.55, rx: 0.052, ry: 0.029, tone: 2 },
    { x: 0.70, y: 0.61, rx: 0.023, ry: 0.015, tone: 1 },
  ];
  const drawBedWithRocks = (c: Brush, time: number, rain: boolean) => {
    baseBed(c, time, rain);
    c.save();
    for (const rock of rocks) {
      const x = w * rock.x,
        y = h * rock.y,
        rx = w * rock.rx,
        ry = h * rock.ry,
        drift = Math.sin(time * 0.54 + rock.x * 18) * scale * 1.4;
      c.save();
      c.translate(x + drift, y + Math.sin(time * 0.4 + rock.y * 9) * scale);
      c.scale(rx, ry);
      c.fillStyle = "#153a4b35";
      c.beginPath();
      c.ellipse(0.08, 0.18, 1.13, 0.82, -0.08, 0, tau);
      c.fill();
      const stone = c.createLinearGradient(-0.7, -0.8, 0.4, 0.9);
      stone.addColorStop(0, rock.tone === 1 ? "#9eb8b5a8" : "#829fa5b8");
      stone.addColorStop(0.48, rock.tone === 2 ? "#557b83c9" : "#4d737cbf");
      stone.addColorStop(1, "#244d5cbd");
      c.fillStyle = stone;
      c.beginPath();
      c.moveTo(-1, 0.04);
      c.bezierCurveTo(-1.04, -0.44, -0.6, -0.87, -0.22, -0.77);
      c.bezierCurveTo(0.03, -1.04, 0.35, -0.67, 0.59, -0.72);
      c.bezierCurveTo(0.96, -0.48, 1.03, -0.1, 0.88, 0.28);
      c.bezierCurveTo(0.6, 0.7, 0.21, 0.72, -0.1, 0.62);
      c.bezierCurveTo(-0.51, 0.8, -0.92, 0.51, -1, 0.04);
      c.fill();
      c.strokeStyle = "#c6e9e153";
      c.lineWidth = 0.035;
      c.beginPath();
      c.moveTo(-0.67, -0.2);
      c.quadraticCurveTo(-0.29, -0.65, 0.13, -0.53);
      c.stroke();
      c.restore();
    }
    c.restore();
  };
  const shadows = [canopy(w, h, s, false), canopy(w, h, s, true)];

  // Narrow bands of reflected sky and their darker, leeward slopes.
  // Bake the wave fields once and move them in opposing directions.
  const waves = [0, 1].map((i) => {
    const tex = layer(w + 160, h + 110);
    for (let j = 0; j < 1900; j++) {
      const x = rand() * tex.canvas.width,
        y = rand() * tex.canvas.height;
      const l = (12 + rand() * 78) * scale;
      const a = (rand() - 0.5) * 0.21 + i * 0.08;
      oval(tex, x, y + 3 * scale, l, 2.5 * scale, "#317eb61c", a);
      oval(tex, x, y, l * 0.84, 1.7 * scale, "#9de9ff55", a);
    }
    const blur = layer(tex.canvas.width, tex.canvas.height);
    blur.filter = "blur(" + Math.max(1.2, scale * 2.3) + "px)";
    blur.drawImage(tex.canvas, 0, 0);
    return blur.canvas;
  });
  const glints = Array.from({ length: 190 }, () => ({
    x: w * rand(),
    y: h * rand(),
    phase: tau * rand(),
    length: scale * (4 + rand() * 26),
  }));
  function surface(c: Brush, time: number, night: boolean, rain: boolean) {
    c.save();
    const wind = rain ? 1.7 : 1;
    for (const [i, tex] of waves.entries()) {
      const phase = time * (0.19 + 0.05 * i) + Math.PI * i;
      c.globalAlpha = 0.09 + 0.04 * Math.sin(phase * 2);
      c.drawImage(tex, -80 + Math.sin(phase) * 66, -55 + Math.cos(phase) * 40);
    }
    // Refract the moving shadows in narrow bands at the water surface.
    for (const [i, shadow] of shadows.entries()) {
      const t = time * (0.39 + i * 0.13);
      c.globalAlpha = (i ? 0.16 : 0.08) * (night ? 0.55 : 1);
      const drift = 9 * Math.sin(t) * s,
        lift = 7 * Math.cos(t * 1.17) * s;
      const step = Math.max(2, Math.round(h / 280));
      for (let y = 0; y < h; y += step) {
        const dy = Math.min(step, h - y);
        const wave =
          Math.sin(y * 0.068 + time * 1.6) +
          0.44 * Math.sin(y * 0.148 - time * 2.35);
        const offset = drift + wave * wind * (2 + i) * s;
        c.drawImage(shadow, 32 + offset, 32 + y + lift, w, dy, 0, y, w, dy);
      }
    }
    c.restore();
    if (!night && !rain) flyover(c, w, h, scale, time);
    c.save();
    for (const p of glints) {
      const t = p.phase + time * 0.86 + p.x * 0.01;
      const x = p.x + Math.sin(t * 0.68) * 12 * scale,
        y = p.y + Math.cos(t) * 5 * scale;
      const shine = Math.max(0, Math.sin(t)) ** 4;
      c.globalAlpha = (0.04 + 0.42 * shine) * (night || rain ? 0.4 : 1);
      const len = p.length * (0.55 + 0.45 * Math.sin(t * 0.92));
      c.beginPath();
      c.moveTo(x - len, y);
      const slope = Math.cos(p.phase) * len * 0.12;
      c.bezierCurveTo(
        x - len * 0.32,
        y - slope,
        x,
        y + slope,
        x + len,
        y - scale,
      );
      c.bezierCurveTo(
        x,
        y + slope + scale * 1.7,
        x - len * 0.32,
        y - slope + scale,
        x - len,
        y,
      );
      c.fillStyle = "#d6fbff";
      c.fill();
      if (shine > 0.8) {
        oval(c, x, y, len * 0.23, 0.93 * scale, "#ffffff", 0.06);
        oval(
          c,
          x - len * 0.26,
          y + scale * 4,
          len * 0.37,
          0.65 * scale,
          "#c2f2ff",
          -0.04,
        );
      }
    }
    c.restore();
  }
  return { drawBed: drawBedWithRocks, surface };
}
