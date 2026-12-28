// The bed and floating gardens are painted once at the current viewport size.
const tau = Math.PI * 2;
export function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
type Brush = CanvasRenderingContext2D;
export function layer(w: number, h: number) {
  if (typeof document === "undefined") {
    return new OffscreenCanvas(Math.ceil(w), Math.ceil(h)).getContext(
      "2d",
    ) as unknown as Brush;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return canvas.getContext("2d")!;
}
export function oval(
  c: Brush,
  x: number,
  y: number,
  a: number,
  b: number,
  color: string,
  angle = 0,
) {
  c.beginPath();
  c.ellipse(x, y, a, b, angle, 0, tau);
  c.fillStyle = color;
  c.fill();
}
export function haze(c: Brush, x: number, y: number, r: number, color: string) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "transparent");
  c.fillStyle = gradient;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function pebble(
  c: Brush,
  x: number,
  y: number,
  r: number,
  random: () => number,
) {
  const angle = random() * tau;
  c.save();
  c.translate(x, y);
  const warm = random() > 0.55;
  haze(c, r * 0.19, r * 0.28, r * 1.47, "#042d2af0");
  const g = c.createRadialGradient(
    -r * 0.32,
    -r * 0.4,
    0,
    -r * 0.1,
    -r * 0.2,
    r * 1.16,
  );
  g.addColorStop(0, warm ? "#c8ca98" : "#9bc8a3");
  g.addColorStop(0.53, warm ? "#939b71" : "#699c83");
  g.addColorStop(0.87, "#336655");
  g.addColorStop(1, "#143f39");
  c.rotate(angle);
  c.beginPath();
  for (let j = 0; j < 32; j++) {
    const t = (tau * j) / 32,
      d = r * (0.96 + 0.066 * Math.sin(t * 3 + angle) + 0.04 * Math.cos(5 * t));
    c.lineTo(Math.cos(t) * d, Math.sin(t) * d * 0.77);
  }
  c.closePath();
  c.fillStyle = g;
  c.fill();
  c.clip();
  for (let j = 0; j < r * 2; j++) {
    oval(
      c,
      (random() - 0.5) * r * 2,
      (random() - 0.5) * r * 1.6,
      random() * r * 0.074,
      r * 0.032,
      j % 2 ? "#1c544126" : "#fffbb728",
    );
  }
  c.restore();
}
export function paintBed(w: number, h: number, scale: number, banks: number) {
  const c = layer(w, h),
    rand = seeded(83);
  const water = c.createLinearGradient(0, 0, w * 0.47, h);
  const spring = banks === 0,
    wood = banks === 2;
  const palette = spring
    ? ["#90e9eb", "#268fc0", "#12457a"]
    : wood
      ? ["#8d9651", "#357566", "#123d44"]
      : ["#6bd6ac", "#259e8d", "#176f73"];
  palette.forEach((color, i) => water.addColorStop(i / 2, color));
  c.fillStyle = water;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 66; i++) {
    haze(
      c,
      rand() * w,
      rand() * h,
      (65 + rand() * 245) * scale,
      rand() > 0.56
        ? spring
          ? "#80f7ff52"
          : wood
            ? "#e7c77548"
            : "#9ae59748"
        : spring
          ? "#0c379847"
          : "#00556347",
    );
  }
  for (let i = 0; i < 320; i++) {
    const x = rand() * w,
      y = rand() * h;
    const r = (0.3 + rand()) * scale;
    for (let j = 0; j < 17; j++)
      oval(
        c,
        x + (rand() - 0.5) * 39 * scale,
        y + (rand() - 0.5) * 26 * scale,
        r * rand() * 2,
        r * rand() * 1.35,
        rand() > 0.5 ? "#043f4626" : "#c0eed423",
      );
  }
  // Shallow shelves catch the light through gaps in the floating plants.
  for (const [u, v] of [
    [0.085, 0.33],
    [0.12, 0.68],
    [0.32, 0.91],
    [0.7, 0.08],
    [0.89, 0.23],
    [0.94, 0.53],
    [0.81, 0.86],
    [0.29, 0.09],
  ]) {
    const x = u * w,
      y = v * h,
      s = Math.min(scale, w / 790);
    haze(
      c,
      x,
      y,
      310 * s,
      spring ? "#b6fbf4de" : wood ? "#a0985177" : "#8af5a6e0",
    );
    for (let i = 0; i < 45; i++) {
      const px = x + (rand() - 0.5) * 220 * s,
        py = y + (rand() - 0.5) * 210 * s;
      haze(
        c,
        px,
        py,
        (12 + rand() * 76) * s,
        i % 3 ? (spring ? "#c5ffff38" : "#afff932d") : "#035e5233",
      );
    }
    c.globalAlpha = spring ? 0.38 : 0.68;
    for (let j = 0; j < 95; j++) {
      const a = rand() * tau,
        d = rand() ** 0.65 * 108 * s;
      pebble(
        c,
        x + d * Math.cos(a),
        y + d * Math.sin(a),
        s * (2 + rand() ** 3 * (j < 84 ? 11 : 32)),
        rand,
      );
    }
    c.globalAlpha = 1;
  }
  // Soft mineral mottling at several scales, baked into the bed once.
  for (const size of [43, 15, 5, 1.8]) {
    const noise = layer(w / (size * scale), h / (size * scale));
    const pixels = noise.createImageData(
      noise.canvas.width,
      noise.canvas.height,
    );
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = rand() * 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = 255;
    }
    noise.putImageData(pixels, 0, 0);
    c.globalCompositeOperation = "soft-light";
    c.globalAlpha = size > 10 ? 0.14 : 0.045;
    c.drawImage(noise.canvas, 0, 0, w, h);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  // Long submerged ribbons along the shore.
  for (let i = 0; i < (spring ? 0 : 54); i++) {
    const x = rand() * w,
      y = rand() > 0.5 ? h : 0,
      d = y === 0 ? 1 : -1;
    c.strokeStyle = "#07463835";
    for (let j = 0; j < 5; j++) {
      const dx = (rand() - 0.5) * 144 * scale,
        dy = (40 + rand() * 136) * d * scale;
      c.lineWidth = (1 + rand() * 4) * scale;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(
        x + dx,
        y + dy * 0.33,
        x + dx * 0.27,
        y + dy * 0.73,
        x + dx,
        y + dy,
      );
      c.stroke();
    }
  }
  return c.canvas;
}

function pad(c: Brush, x: number, y: number, r: number, rand: () => number) {
  const hue = rand();
  const lotusLeaf = r > 43;
  const colors = lotusLeaf
    ? ["#165d46", "#58975a", "#bad875"]
    : hue < 0.24
      ? ["#255537", "#65a146", "#b4d664"]
      : hue < 0.59
        ? ["#175a4b", "#45925c", "#8ac77b"]
        : ["#0f5448", "#347c57", "#65af74"];
  c.save();
  c.translate(x, y);
  const gradient = c.createLinearGradient(-r * 0.45, -r, r * 0.4, r);
  gradient.addColorStop(0, colors[2]);
  gradient.addColorStop(0.46, colors[1]);
  gradient.addColorStop(1, colors[0]);
  c.rotate(rand() * tau);
  c.scale(1, 0.79 + rand() * 0.23);
  const start = lotusLeaf ? 0 : 0.07 + rand() * 0.28;
  const lobes = 8 + Math.floor(rand() * 6);
  const nick = 1 + rand() * 4;
  c.beginPath();
  c.moveTo(r * 0.08, 0);
  for (let j = 0; j <= 96; j++) {
    const a = start + ((tau - 2 * start) * j) / 96;
    const size =
      r *
      (0.977 +
        (lotusLeaf ? 0.022 : 0.015) * Math.cos(lobes * a + Math.cos(a * 3)) +
        0.053 * Math.sin(3 * a + hue * 6) -
        0.086 * Math.exp(-(((a - nick) / 0.085) ** 2)) +
        0.013 * rand());
    c.lineTo(Math.cos(a) * size, Math.sin(a) * size * 0.94);
  }
  c.closePath();
  c.shadowColor = "#022f37a8";
  c.shadowBlur = r * 0.095;
  c.shadowOffsetY = r * 0.115;
  c.shadowOffsetX = r * 0.043;
  c.fillStyle = gradient;
  c.fill();
  c.shadowColor = "transparent";
  c.strokeStyle = "#b6b96990";
  c.lineWidth = Math.max(0.65, r * 0.025);
  c.stroke();
  c.clip();
  haze(c, 0, 0, r * 0.86, "#133f2b70");
  // Subtle folding and stippling between the veins.
  for (let j = 0; j < lobes; j++) {
    c.rotate(tau / lobes);
    const fold = c.createLinearGradient(0, 0, 0, r * 0.44);
    fold.addColorStop(0, "#032d2224");
    fold.addColorStop(0.55, "#f8ffb810");
    fold.addColorStop(1, "#13361b0d");
    c.fillStyle = fold;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 1.15 * r, 0, tau / lobes);
    c.fill();
  }
  for (let j = 0; j < r * 1.8; j++) {
    const a = j * 2.39996,
      d = r * Math.sqrt((j * 13.81) % 1);
    oval(
      c,
      d * Math.cos(a),
      d * Math.sin(a),
      r * 0.026,
      r * 0.019,
      j % 3 ? "#f8ff9d1c" : "#00362628",
    );
  }
  for (let i = 0; i < lobes; i++) {
    c.rotate(tau / lobes);
    c.strokeStyle = lotusLeaf ? "#d9f4955c" : "#d9f49538";
    c.lineWidth = r * 0.013;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(
      0.55 * r,
      (rand() - 0.4) * 0.16 * r,
      r * (0.78 + rand() * 0.23),
      0,
    );
    c.stroke();
    for (let j = 0; j < 5; j++) {
      const a = 0.24 + 0.114 * j;
      c.strokeStyle = "#d2fc9c33";
      c.lineWidth = r * 0.012;
      c.beginPath();
      c.moveTo(r * a, 0.013 * r);
      c.quadraticCurveTo(
        r * (a + 0.11),
        0,
        r * (a + 0.24),
        (j % 2 ? 1 : -1) * 0.118 * r,
      );
      c.stroke();
    }
  }
  oval(c, 0, 0, r * 0.077, r * 0.077, "#daed8f8a");
  for (let i = 0; i < 3; i++) {
    const a = rand() * tau,
      d = rand() * 0.63 * r,
      b = (0.018 + rand() * 0.046) * r;
    oval(c, Math.cos(a) * d, Math.sin(a) * d, b, b, "#164f456b");
    oval(
      c,
      Math.cos(a) * d - b * 0.27,
      Math.sin(a) * d - b * 0.32,
      b * 0.63,
      b * 0.63,
      "#e4ffeebd",
    );
  }
  c.restore();
}
function lotus(c: Brush, x: number, y: number, r: number, variant: number) {
  const rand = seeded(317 + variant * 271);
  const ivory = variant === 1 || variant === 3;
  const opening = [1, 0.82, 0.93, 1, 0.64, 0.51][variant];
  c.save();
  c.translate(x, y);
  c.rotate((rand() - 0.5) * 0.64);
  c.scale(r * 1.23, r * 1.01);
  haze(c, 0.1, 0.22, 1.42, "#091e23c4");
  function petal(angle: number, row: number, front: boolean) {
    c.save();
    c.rotate(angle);
    const curl = (rand() - 0.5) * 0.48;
    const length = (1.08 - row * 0.18) * (0.87 + rand() * 0.22);
    const width = (0.39 - row * 0.045) * (0.82 + rand() * 0.36);
    c.scale(width, length * (front ? 0.83 : 1.05));
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(-0.95, -0.19, -1.18, -0.63, curl - 0.32, -0.91);
    c.quadraticCurveTo(curl, -0.99, curl + 0.07, -1.04);
    c.bezierCurveTo(0.39 + curl, -0.86, 1.21, -0.71, 0.84, -0.38);
    c.quadraticCurveTo(0.54, -0.06, 0, 0);
    const g = c.createLinearGradient(-0.39, 0, 0.1, -1.05);
    g.addColorStop(0, front ? "#b54d64" : "#d5844a");
    g.addColorStop(0.33, ivory ? "#fff3b9" : "#f3b8b3");
    g.addColorStop(0.7, ivory ? "#fffef1" : "#ffe4dd");
    g.addColorStop(0.96, ivory ? "#f4cece" : "#e56a98");
    g.addColorStop(1, ivory ? "#eeabb8" : "#b63165");
    c.fillStyle = g;
    c.shadowColor = "#4e163963";
    c.shadowOffsetY = r * 0.05;
    c.shadowBlur = r * 0.095;
    c.fill();
    c.shadowColor = "transparent";
    c.clip();
    const fold = c.createLinearGradient(-1, 0, 1, 0);
    fold.addColorStop(0, "#ab355783");
    fold.addColorStop(0.46, "#ffffff12");
    fold.addColorStop(0.8, "#ffffff9a");
    fold.addColorStop(1, "#f0aeaa37");
    c.fillStyle = fold;
    c.fillRect(-1.4, -1.2, 2.8, 1.3);
    for (let j = -5; j <= 5; j++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(j * 0.225, -0.57, curl + j * 0.05, -1.05);
      c.lineWidth = 0.024;
      c.strokeStyle = j % 2 ? "#bd315519" : "#fffdf663";
      c.stroke();
    }
    c.restore();
  }
  c.scale(opening, 1);
  const frontPetals = [];
  for (let row = 0; row < 3; row++) {
    const count = 9 - row * 2;
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count + row * 0.51 + (rand() - 0.5) * 0.22;
      if (Math.cos(a) < -0.36) frontPetals.push({ a, row });
      else petal(a, row, false);
    }
  }
  for (let i = 0; i < 48; i++) {
    const a = i * 2.4,
      d = 0.14 + rand() * 0.175;
    oval(
      c,
      Math.cos(a) * d,
      Math.sin(a) * d,
      0.045,
      0.021,
      i % 3 ? "#ffb52e" : "#fff39b",
      a,
    );
  }
  oval(c, 0, 0, 0.155, 0.138, "#e6aa37");
  oval(c, -0.01, -0.03, 0.135, 0.104, "#ffdf6d");
  for (let i = 0; i < 8; i++)
    oval(
      c,
      0.09 * Math.cos(i * 2.4),
      -0.03 + 0.071 * Math.sin(i * 2.4),
      0.017,
      0.015,
      "#a1782d",
    );
  for (const { a, row } of frontPetals.reverse()) {
    c.save();
    c.translate(0, 0.13);
    c.scale(1, opening);
    petal(a, row, true);
    c.restore();
  }
  c.restore();
}
function sedge(
  c: Brush,
  x: number,
  y: number,
  rotation: number,
  scale: number,
  rand: () => number,
) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(scale, scale);
  c.shadowColor = "#002e2c9c";
  c.shadowBlur = 7;
  c.shadowOffsetY = 8;
  for (let i = 0; i < 32; i++) {
    c.save();
    c.rotate((rand() - 0.5) * 2.2);
    const length = 60 + rand() * 132,
      bend = (rand() - 0.5) * length * 0.68;
    const g = c.createLinearGradient(0, 0, length, 0);
    g.addColorStop(0, "#19351e");
    g.addColorStop(0.56, i % 3 ? "#4f842d" : "#92af38");
    g.addColorStop(1, "#dbdf6c");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -3);
    c.quadraticCurveTo(length * 0.55, -12, length, bend);
    c.quadraticCurveTo(length * 0.55, 4, 0, 3);
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = "#def68173";
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(length * 0.55, -5, length, bend);
    c.stroke();
    c.restore();
  }
  c.restore();
}
export function paintGarden(w: number, h: number, scale: number) {
  const rand = seeded(728),
    c = layer(w, h);
  const piles = [
    [0.015, 0.235, 1.05],
    [0.18, -0.03, 0.83],
    [0.39, 0.02, 0.57],
    [0.6, -0.045, 0.91],
    [0.55, 1.07, 1.23],
    [0.88, 0.02, 1.15],
    [1, 0.29, 0.8],
    [0.96, 0.66, 1.04],
    [0.8, 1.02, 0.92],
    [0.21, 0.985, 0.78],
    [0.018, 0.79, 1.23],
  ];
  for (const [u, v, size] of piles) {
    const x = w * u,
      y = h * v,
      r = scale * size * 127;
    haze(c, x + 12, y + 20, r * 1.69, "#002d38ef");
    for (let j = 0; j < 245; j++) {
      const a = rand() * tau,
        dist = Math.sqrt(rand()) * r * 1.32;
      const radius = (0.55 + rand() * 1.9) * scale;
      oval(
        c,
        x + dist * 1.18 * Math.cos(a),
        y + dist * Math.sin(a),
        radius,
        radius * 0.82,
        rand() > 0.32 ? "#a7ca68" : "#4b9f59",
        a,
      );
    }
    const leaves = [];
    for (let j = 0; j < 28; j++) {
      const a = rand() * tau,
        dist = Math.sqrt(rand()) * r;
      leaves.push({
        x: x + Math.cos(a) * dist * 1.29,
        y: y + Math.sin(a) * dist,
        r: (9 + rand() ** 2 * 39) * scale,
      });
    }
    leaves.sort((a, b) => a.r - b.r);
    for (const l of leaves) pad(c, l.x, l.y, l.r, rand);
  }
  const s = Math.min(scale, w / 775);
  for (const [u, v, r] of [
    [0.038, 0.18, 78],
    [0.15, 0.12, 51],
    [0.01, 0.74, 70],
    [0.14, 0.91, 63],
    [0.91, 0.05, 86],
    [0.99, 0.33, 61],
    [0.925, 0.71, 79],
    [0.83, 0.94, 57],
    [0.49, 0, 65],
  ]) {
    pad(c, u * w, v * h, s * r, rand);
  }
  const blooms = [
    [0.1, 0.225, 39],
    [0.905, 0.125, 26],
    [0.911, 0.612, 37],
    [0.124, 0.826, 38],
    [0.8, 0.936, 22],
    [0.367, 0.055, 18],
  ];
  for (const [variant, [u, v, r]] of blooms.entries()) {
    pad(c, u * w - 16 * scale, v * h + 8 * scale, r * 1.39 * scale, rand);
    lotus(c, u * w, v * h, r * scale, variant);
  }
  sedge(c, -12, h * 0.49, -0.9, s * 0.92, rand);
  sedge(c, w + 10, h * 0.88, 3.82, s, rand);
  sedge(c, w * 0.77, -12, 2.23, s * 0.76, rand);
  sedge(c, w * 0.02, h + 8, -0.83, s * 1.09, rand);
  return c.canvas;
}

// Backlit willow sprays cast a soft shadow on the water below.
export function paintWillow(scale: number) {
  const c = layer(365 * scale, 365 * scale),
    rand = seeded(376);
  c.scale(scale, scale);
  for (let j = 0; j < 6; j++) {
    c.save();
    c.rotate(0.06 + j * 0.265 + rand() * 0.18);
    const length = 176 + rand() * 118;
    const bend = (rand() - 0.5) * 105;
    c.beginPath();
    c.moveTo(-8, 0);
    c.quadraticCurveTo(length * 0.5, 0, length, bend);
    c.strokeStyle = "#514b24";
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < 19; i++) {
      const u = (i + rand() * 0.8) / 19;
      c.save();
      c.translate(u * length, bend * u * u);
      c.rotate(
        Math.atan2(2 * bend * u, length) +
          (i % 2 ? 1 : -1) * (0.28 + rand() * 0.64),
      );
      const l = (60 + rand() * 74) * (1 - u * 0.45);
      const curl = rand() * 36 - 10;
      const g = c.createLinearGradient(0, 0, l, 0);
      g.addColorStop(0, "#183e25");
      g.addColorStop(0.56, i % 3 ? "#68813c" : "#a3a849");
      g.addColorStop(1, "#d7d37a");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(l * 0.37, -10, l, curl);
      c.quadraticCurveTo(l * 0.37, 6, 0, 0);
      c.fill();
      c.strokeStyle = "#e6f89a69";
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(l * 0.37, -2, l, curl);
      c.stroke();
      c.restore();
    }
    c.restore();
  }
  const result = layer(c.canvas.width, c.canvas.height);
  result.shadowColor = "#001d23aa";
  result.shadowBlur = 13 * scale;
  result.shadowOffsetY = 22 * scale;
  result.drawImage(c.canvas, 0, 0);
  return result.canvas;
}
