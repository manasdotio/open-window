import { layer, seeded } from "./pondArt";
import { stoneArt } from "./gardenArt";

// The gravel banks slope into a winding channel. Pebbles lose contrast
// as the water deepens, but sand ridges still show through.
export function skyBed(width: number, height: number, scale: number) {
  const ratio = Math.min(1, Math.sqrt(440000 / (width * height)));
  const w = Math.ceil(width * ratio),
    h = Math.ceil(height * ratio);
  const s = scale * ratio;
  const floor = layer(w, h),
    rand = seeded(381);
  floor.fillStyle = "#abbaa9";
  floor.fillRect(0, 0, w, h);
  const stones = Array.from(
    { length: 14 },
    (_, i) => stoneArt(46, 13 + i).image,
  );
  function rock(x: number, y: number, r: number) {
    const tile = stones[Math.floor(rand() * stones.length)];
    floor.drawImage(tile, x - 2 * r, y - 2 * r, r * 4, r * 4);
  }
  for (let i = 0; i < 8600; i++) {
    const x = rand() * w,
      y = rand() * h;
    rock(x, y, (2.5 + rand() ** 2 * 11) * s);
  }
  for (let i = 0; i < 50; i++) {
    const x = rand() * w,
      y = rand() * h;
    for (let j = 0; j < 24; j++) {
      rock(
        x + (rand() - 0.5) * 130 * s,
        y + (rand() - 0.5) * 95 * s,
        (4 + rand() ** 3 * 13) * s,
      );
    }
  }
  // A multi-scale, smoothly interpolated height field breaks up the shelves.
  const noise = new Float32Array(256 * 256).map(() => rand() - 0.5);
  function sample(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const fx = x - ix,
      fy = y - iy,
      idx = (iy & 255) * 256;
    const a = idx + (ix & 255),
      b = idx + ((ix + 1) & 255);
    return (
      (noise[a] * (1 - fx) + noise[b] * fx) * (1 - fy) +
      (noise[(a + 256) & 65535] * (1 - fx) + noise[(b + 256) & 65535] * fx) * fy
    );
  }
  const pixels = floor.getImageData(0, 0, w, h),
    source = pixels.data;
  const depth = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const channel = x / w - 0.61 - 0.1 * Math.sin((y / h) * 5.8 - 1.35);
      const terrain =
        sample(x / (115 * s), y / (115 * s)) * 0.38 +
        sample(x / (36 * s), y / (36 * s)) * 0.21 +
        sample(x / (9 * s), y / (9 * s)) * 0.095;
      const slope = Math.min(1, Math.abs(channel + terrain * 0.15) * 3.78);
      const shelf = Math.min(
        1,
        Math.max(0, slope * slope * (3 - 2 * slope) * 0.91 + terrain * 0.52),
      );
      const i = y * w + x,
        k = i * 4;
      depth[i] = 1 - shelf * 0.67;
      const value =
        (source[k] * 0.5 + source[k + 1] * 0.5 - 127) *
        (0.032 + (0.43 + terrain * 0.45) * shelf);
      const ridges = Math.sin(
        ((x + 0.34 * y) / s) * 0.26 +
          3.7 * Math.sin((y / s) * 0.026) +
          terrain * 3,
      );
      const light =
        terrain * 26 + value + rand() * 3 + (1 - shelf) * ridges * 5;
      source[k] = 53 + shelf * 71 + light;
      source[k + 1] = 136 + shelf * 80 + light * 0.89;
      source[k + 2] = 181 + shelf * 38 + light * 0.71;
    }
  // Bake the outcrop into the refracted image. Its high points sit closer
  // to the surface, with smaller stones gathering around the downstream edge.
  const unit = Math.min(s, w / 550, h / 470);
  const cluster = layer(w, h);
  const scatter = seeded(331);
  for (let i = 0; i < 42; i++) {
    const angle = scatter() * Math.PI * 2;
    const radius = 0.5 + scatter() * 0.85;
    const x = 0.54 * w + Math.cos(angle) * radius * 120 * unit;
    const y =
      0.55 * h + (Math.sin(angle) * radius * 48 - Math.cos(angle) * 26) * unit;
    const r = (3 + scatter() ** 2 * 10) * unit;
    cluster.drawImage(
      stones[i % stones.length],
      x - 2 * r,
      y - 2 * r,
      4 * r,
      4 * r,
    );
  }
  for (const [dx, dy, r, index] of [
    [91, -37, 17, 2],
    [56, -13, 32, 5],
    [-68, 29, 26, 1],
    [8, 32, 16, 7],
    [-11, -8, 46, 4],
    [-41, -42, 13, 3],
  ]) {
    const x = w * 0.54 + dx * unit,
      y = h * 0.55 + dy * unit;
    cluster.drawImage(
      stones[index],
      x - 2 * r * unit,
      y - 2 * r * unit,
      4 * r * unit,
      4 * r * unit,
    );
  }
  const slate = cluster.getImageData(0, 0, w, h).data;
  for (let i = 0; i < depth.length; i++) {
    const k = i * 4;
    if (!slate[k + 3]) continue;
    const cover = slate[k + 3] / 255;
    const shade = slate[k + 1];
    const blend = cover * (0.78 - depth[i] * 0.14);
    source[k] += (shade * 0.69 + 3 - source[k]) * blend;
    source[k + 1] += (shade * 0.73 + 59 - source[k + 1]) * blend;
    source[k + 2] += (shade * 0.61 + 89 - source[k + 2]) * blend;
    depth[i] *= 1 - cover * (0.1 + shade * 0.0017);
  }
  const grass = [
    [0.055, 0.41, 0.85],
    [0.91, 0.87, 0.91],
    [0.24, 0.95, 0.75],
  ].flatMap(([u, v, size]) =>
    Array.from({ length: 18 }, () => {
      const x = u * width + (rand() - 0.5) * 31 * scale * size,
        y = v * height + (rand() - 0.5) * 18 * scale * size;
      const length = (18 + rand() * 55) * scale * size;
      return {
        x,
        y,
        length,
        angle: rand() * 1.96 - 1.59 + 0.64 * Math.sin(u * 23 + v * 8),
        phase: rand() * 6.28,
        tint: rand(),
      };
    }),
  );
  const view = layer(w, h);
  const image = view.createImageData(w, h);
  const out = image.data;
  out.fill(255); // The bed stays opaque as the refracted RGB channels change.
  // Sample wave normals on a coarse grid and interpolate the bent rays
  // between samples. Depth determines how far a stone appears to shift.
  const step = 6,
    cols = Math.ceil(w / step) + 1,
    rows = Math.ceil(h / step) + 1;
  const dx = new Float32Array(cols * rows),
    dy = new Float32Array(cols * rows);
  const light = new Float32Array(cols * rows);
  const horizontal = new Float64Array(cols);
  function draw(c: CanvasRenderingContext2D, time: number, rain: number) {
    const t = time * 0.65,
      power = s * (1 + rain * 0.55);
    for (let x = 0; x < cols; x++)
      horizontal[x] = Math.sin(((x * step) / s) * 0.018 - t);
    for (let y = 0, i = 0; y < rows; y++) {
      const v = (y * step) / s;
      const cross = Math.cos(v * 0.035 + t),
        drift = Math.sin(v * 0.06 - t);
      for (let x = 0; x < cols; x++, i++) {
        const u = (x * step) / s;
        const a = u * 0.037 + v * 0.054 + t * 1.8 + horizontal[x];
        const b = v * 0.081 - u * 0.024 - t * 1.37 + cross;
        const d = u * 0.097 + v * 0.016 + t * 1.67 + drift;
        const ca = Math.cos(a),
          cb = Math.cos(b),
          cd = Math.cos(d);
        dx[i] = power * (1.9 * ca - 0.86 * cb + 0.8 * cd);
        dy[i] = power * (1.6 * ca + 1.67 * cb + 0.4 * cd);
        // Converging rays form brighter streaks on the bottom.
        const focus =
          Math.sin(a) * 0.32 + Math.sin(b) * 0.42 + Math.sin(d) * 0.26;
        light[i] =
          (focus * 6 + Math.max(0, focus - 0.42) ** 2 * 111) *
          (1 - rain * 0.68);
      }
    }
    for (let y = 0; y < h; y++) {
      const row = Math.floor(y / step) * cols,
        f = (y % step) / step;
      for (let x = 0; x < w; x += step) {
        const a = row + x / step,
          b = a + cols;
        let u = dx[a] * (1 - f) + dx[b] * f,
          v = dy[a] * (1 - f) + dy[b] * f,
          l = light[a] * (1 - f) + light[b] * f;
        const du = (dx[a + 1] * (1 - f) + dx[b + 1] * f - u) / step,
          dv = (dy[a + 1] * (1 - f) + dy[b + 1] * f - v) / step;
        const dl = (light[a + 1] * (1 - f) + light[b + 1] * f - l) / step;
        const end = Math.min(w, x + step);
        for (let j = x; j < end; j++, u += du, v += dv, l += dl) {
          const i = y * w + j,
            deep = depth[i],
            k = i * 4;
          const px = Math.max(0, Math.min(w - 1.001, j + u * deep)),
            py = Math.max(0, Math.min(h - 1.001, y + v * deep));
          const p = ((py | 0) * w + (px | 0)) * 4,
            fx = px - (px | 0),
            fy = py - (py | 0);
          // Reuse the four bilinear weights across all three channels.
          const q = p + w * 4;
          const tl = (1 - fx) * (1 - fy),
            tr = fx * (1 - fy),
            bl = (1 - fx) * fy,
            br = fx * fy;
          out[k] =
            source[p] * tl +
            source[p + 4] * tr +
            source[q] * bl +
            source[q + 4] * br +
            l;
          out[k + 1] =
            source[p + 1] * tl +
            source[p + 5] * tr +
            source[q + 1] * bl +
            source[q + 5] * br +
            l;
          out[k + 2] =
            source[p + 2] * tl +
            source[p + 6] * tr +
            source[q + 2] * bl +
            source[q + 6] * br +
            l;
        }
      }
    }
    view.putImageData(image, 0, 0);
    c.drawImage(view.canvas, 0, 0, width, height);
    // Individual ribbons flex from fixed roots with a delay towards the tips.
    for (const blade of grass) {
      const { x, y, length, angle, phase, tint } = blade;
      const bend = Math.sin(t * 1.57 + x * 0.018 + y * 0.01) * 0.23;
      const a = angle + bend + 0.08 * Math.sin(phase + t * 2);
      const tx = x + length * Math.cos(a),
        ty = y + length * Math.sin(a);
      const curve = Math.sin(t * 2 + phase) * length * 0.15;
      const half = (2 + tint * 3.6) * scale;
      const fill = c.createLinearGradient(x, y, tx, ty);
      fill.addColorStop(0, "#0b53662a");
      fill.addColorStop(0.21, "#12515fa8");
      fill.addColorStop(0.54, tint > 0.5 ? "#509776cd" : "#26756ecd");
      fill.addColorStop(1, tint > 0.5 ? "#b7e38ebf" : "#57b9a4b9");
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(
        length * 0.25,
        curve - half,
        length * 0.6,
        -curve - half,
        length,
        0,
      );
      c.bezierCurveTo(
        length * 0.6,
        -curve + half,
        length * 0.25,
        curve + half,
        0,
        0,
      );
      c.restore();
      c.fillStyle = fill;
      c.fill();
    }
  }
  return draw;
}
