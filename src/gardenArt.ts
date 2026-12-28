import { layer, oval, seeded } from "./pondArt";

type Brush = CanvasRenderingContext2D;
const tau = Math.PI * 2;

// Rounded slate, with a broken mineral vein and small patches of moss.
export function stoneArt(radius: number, seed: number, movable = false) {
  const r = Math.ceil(radius);
  const ground = layer(4 * r, 4 * r);
  const c = movable ? layer(4 * r, 4 * r) : ground;
  const random = seeded(732 * seed);
  c.translate(2 * r, 2 * r);
  if (movable) ground.translate(2 * r, 2 * r);
  const tilt = (random() - 0.5) * 1.8;
  const outline = new Path2D();
  const radiusAt = (t: number) =>
    r *
    (0.95 +
      0.065 * Math.sin(3 * t + seed) +
      0.028 * Math.cos(5 * t + seed) +
      0.009 * Math.sin(12 * t + seed));
  // Sample the same rotated, flattened outline in polar coordinates for the sand.
  const profile = Float32Array.from({ length: 1024 }, (_, i) => {
    const angle = (i * tau) / 1024 - tilt;
    const x = Math.cos(angle),
      y = Math.sin(angle) / 0.785;
    return radiusAt(Math.atan2(y, x)) / Math.hypot(x, y);
  });
  for (let i = 0; i < 128; i++) {
    const t = (i / 128) * tau;
    const a = radiusAt(t);
    const x = a * Math.cos(t),
      y = 0.785 * a * Math.sin(t);
    outline.lineTo(
      x * Math.cos(tilt) - y * Math.sin(tilt),
      x * Math.sin(tilt) + y * Math.cos(tilt),
    );
  }
  outline.closePath();
  ground.fillStyle = "#35241b";
  for (const [offset, blur, alpha] of [
    [0.29, 0.26, 0.38],
    [0.105, 0.1, 0.62],
    [0.03, 0.04, 0.86],
  ]) {
    ground.shadowOffsetX = r * offset * 0.75;
    ground.shadowOffsetY = r * offset;
    ground.shadowColor = "rgba(46,27,15," + alpha + ")";
    ground.shadowBlur = r * blur;
    ground.fill(outline);
  }
  ground.shadowColor = "transparent";
  c.save();
  c.clip(outline);
  const warm = seed % 2 === 0;
  const g = c.createRadialGradient(
    -r * 0.38,
    -r * 0.49,
    0.035 * r,
    -r * 0.13,
    -r * 0.22,
    r * 1.06,
  );
  const colors = warm
    ? ["#aba090", "#8d8376", "#696056", "#413b35", "#282522"]
    : ["#91928a", "#757a75", "#535b5b", "#32383a", "#202427"];
  [0, 0.36, 0.65, 0.87, 1].forEach((v, i) => g.addColorStop(v, colors[i]));
  c.fillStyle = g;
  c.fillRect(-2 * r, -2 * r, 4 * r, 4 * r);
  for (let i = 0; i < 190; i++) {
    const x = (random() - 0.5) * 2 * r,
      y = (random() - 0.5) * 2 * r;
    oval(
      c,
      x,
      y,
      random() * 0.24 * r,
      random() * 0.1 * r,
      random() < 0.5 ? "#f8edd80c" : "#0e12130c",
      tilt,
    );
  }
  if (seed % 3 !== 0) {
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      for (let j = -50; j <= 50; j++) {
        const t = j / 45;
        const y =
          0.15 +
          t * 0.52 +
          0.055 * Math.cos(t * 5 + seed) +
          0.016 * Math.cos(t * 18) +
          random() * 0.014 +
          i * 0.037;
        c.lineTo(t * r, y * r);
      }
      c.lineWidth = (i === 1 ? 0.026 : 0.009) * r;
      c.strokeStyle = "#f2e7d13d";
      c.stroke();
    }
  }
  const texture = c.getImageData(r, r, 2 * r, 2 * r);
  for (let i = 0; i < texture.data.length; i += 4) {
    const value =
      (random() + random() - 1) * 22 + (random() < 0.024 ? random() * 55 : 0);
    for (let j = 0; j < 3; j++) texture.data[i + j] += value;
  }
  c.putImageData(texture, r, r);
  c.restore();
  if (seed === 1 || seed === 5) {
    // Build up velvety moss in overlapping, top-lit tufts.
    for (let n = 0; n < 40; n++) {
      const t = (seed === 1 ? 2.74 : -0.64) + random() * 1.38;
      const x = r * 0.85 * Math.cos(t),
        y = r * 0.73 * Math.sin(t),
        s = r * (0.04 + random() * 0.14);
      oval(c, x + s * 0.25, y + s * 0.37, s * 1.09, s, "#1c1f11ba");
      for (let j = 0; j < 240; j++) {
        const a = random() * tau,
          b = Math.sqrt(random());
        const u = b * Math.cos(a),
          v = b * Math.sin(a);
        const l = 35 + random() * 19 - 15 * (u + v) - b * 15;
        oval(
          c,
          x + s * u,
          y + s * v,
          s * 0.095,
          s * 0.09,
          "hsl(" + (73 + random() * 16) + " 43% " + l + "%)",
        );
      }
    }
  }
  const shadow = movable ? layer(4 * r, 4 * r) : ground;
  if (movable) {
    ground.drawImage(c.canvas, -2 * r, -2 * r);
    shadow.translate(2 * r, 2 * r);
    shadow.filter = "blur(" + r * 0.16 + "px)";
    shadow.fillStyle = "#321f12";
    shadow.fill(outline);
  }
  return {
    image: ground.canvas,
    body: c.canvas,
    shadow: shadow.canvas,
    profile,
  };
}

function bamboo(
  c: Brush,
  x: number,
  y: number,
  angle: number,
  s: number,
  seed: number,
) {
  const rand = seeded(seed);
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(s, s);
  c.strokeStyle = "#42452a";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-28, 0);
  c.quadraticCurveTo(96, -5, 230, 55);
  c.stroke();
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    const l = 62 + rand() * 78;
    const b = 7 + rand() * 8;
    c.save();
    c.translate(t * 230, t * t * 55);
    c.rotate(
      (i % 2 === 0 ? 1 : -1) * (0.26 + rand() * 1.24) * (1 - t * 0.6) + 0.23,
    );
    const g = c.createLinearGradient(0, 0, l, 0);
    g.addColorStop(0, "#273519");
    g.addColorStop(0.64, i % 3 ? "#566528" : "#809035");
    g.addColorStop(1, "#a4a748");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(l * 0.34, -b * 2, l, b * 0.66);
    c.quadraticCurveTo(l * 0.46, b * 1.66, 0, 0);
    c.fill();
    c.fillStyle = "#17281957";
    c.quadraticCurveTo(l * 0.4, -b * 0.48, l, b * 0.66);
    c.quadraticCurveTo(l * 0.46, b * 1.66, 0, 0);
    c.fill();
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(l * 0.4, -b * 0.48, l, b * 0.66);
    c.lineWidth = 0.8;
    c.strokeStyle = "#f8ed9777";
    c.stroke();
    c.restore();
  }
  c.restore();
}

function maple(c: Brush, x: number, y: number, r: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r);
  c.shadowColor = "#57331391";
  c.shadowOffsetX = r * 0.08;
  c.shadowOffsetY = r * 0.14;
  c.shadowBlur = r * 0.12;
  c.strokeStyle = "#884325";
  c.lineWidth = 0.039;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(0, 0.52, 0.14, 0.79);
  c.stroke();
  for (let i = -3; i <= 3; i++) {
    c.save();
    c.rotate(i * 0.635);
    const l = 1 - Math.abs(i) ** 2 * 0.067;
    c.scale(l, l);
    const g = c.createLinearGradient(0, 0, 0, -1);
    g.addColorStop(0, "#a13414");
    g.addColorStop(0.54, "#cf501b");
    g.addColorStop(1, "#f99e31");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0.04);
    for (const sign of [-1, 1]) {
      for (let j = 1; j <= 12; j++) {
        const t = sign < 0 ? j / 12 : 1 - j / 12;
        c.lineTo(
          sign * (j % 2 ? 0.215 : 0.158) * Math.sin(t * Math.PI) * (1.3 - t),
          -t,
        );
      }
    }
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = "#ffca6577";
    c.lineWidth = 0.019;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -0.88);
    c.stroke();
    c.restore();
  }
  c.restore();
}

export function gardenEdges(w: number, h: number, pitch: number) {
  const c = layer(w, h);
  const s = pitch / 16;
  const shadows = layer(w, h);
  bamboo(shadows, w * 1.02, -20, 2.42, s * 1.9, 777);
  bamboo(shadows, w * 0.89, -52, 2.9, s * 1.42, 135);
  bamboo(shadows, -15, h * 0.89, -0.65, s * 1.57, 441);
  bamboo(shadows, -28, h * 0.7, -1.22, s * 1.32, 207);
  c.filter = "blur(" + 9 * s + "px)";
  c.globalAlpha = 0.26;
  c.drawImage(shadows.canvas, 0, 0);
  c.filter = "none";
  c.globalAlpha = 1;
  c.shadowColor = "#362d1894";
  c.shadowBlur = 12 * s;
  c.shadowOffsetY = 14 * s;
  c.shadowOffsetX = 8 * s;
  bamboo(c, -18, h * 0.96, -0.83, s * 0.93, 116);
  bamboo(c, -14, h * 0.81, -1.39, s * 0.79, 207);
  bamboo(c, w + 10, h * 0.065, 2.02, s * 0.85, 298);
  bamboo(c, w + 8, h * 0.03, 2.67, s * 0.96, 855);
  c.shadowColor = "transparent";
  maple(c, 0.41 * w, h * 0.245, 22 * s, 0.93);
  maple(c, 0.6 * w, h * 0.73, 29 * s, -0.69);
  maple(c, 0.655 * w, h * 0.773, 14 * s, 2.19);
  return c.canvas;
}
