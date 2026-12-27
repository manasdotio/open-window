import {
  layer,
  oval,
  haze,
  seeded,
  grain,
  wash,
  stroke,
  type Factory,
} from "./landscape";
export const fireplace: Factory = (c, w, h, opt) => {
  const rand = seeded(824),
    s = Math.min(w / 780, h / 640),
    cx = w * 0.5,
    floor = h * 0.73;
  const wall = layer(w, h);
  wash(wall, w, h, "#211815", "#080708", "#170e0b");
  for (let j = -2; j < Math.ceil(floor / (52 * s)); j++) {
    for (let i = -1; i < w / (124 * s); i++) {
      const x = (i * 124 + (j % 2) * 62) * s,
        y = j * 52 * s;
      wall.fillStyle = ["#35211a", "#251814", "#30201c", "#201517"][
        Math.floor(rand() * 4)
      ];
      wall.beginPath();
      wall.roundRect(x, y, s * 121, s * 49, s * 6);
      wall.fill();
    }
  }
  const dark = wall.createRadialGradient(cx, floor, 0, cx, floor, 510 * s);
  dark.addColorStop(0, "#ef4c09");
  dark.addColorStop(0.55, "#48170a87");
  dark.addColorStop(1, "#050407bb");
  wall.fillStyle = dark;
  wall.fillRect(0, 0, w, h);
  for (let i = 0; i < 410; i++) {
    const x = cx + (rand() - 0.5) * 710 * s,
      y = floor + (rand() - 0.28) * 61 * s;
    oval(
      wall,
      x,
      y,
      rand() * 23 * s,
      rand() * 9 * s,
      ["#692114", "#231715", "#f83c08", "#281819", "#0d0909"][i % 5],
      rand() - 0.5,
    );
  }
  grain(wall, w, h, 13);
  const log = layer(480, 98);
  log.beginPath();
  log.roundRect(20, 6, 430, 86, 25);
  log.clip();
  wash(log, 480, 98, "#db5a19", "#603018", "#2d1711", "#110809", "#9f260d");
  for (let i = 0; i < 470; i++) {
    const x = rand() * 450,
      y = rand() * 90;
    stroke(
      log,
      x,
      y,
      x + rand() * 75,
      y + rand() * 8 - 4,
      1 + rand() * 4,
      rand() < 0.09 ? "#fa691f9c" : "#13080691",
    );
  }
  grain(log, 480, 98, 24);
  const fuels = [
    [-89, 0, -0.25],
    [87, 4, 0.26],
    [-24, -40, 0.08],
  ];
  let level = 2,
    burst = 0;
  function add() {
    if (fuels.length === 6) fuels.shift();
    fuels.push([
      (rand() - 0.5) * 158,
      -21 - fuels.length * 14,
      (rand() - 0.5) * 0.92,
    ]);
    burst = 2;
  }
  const sparks = Array.from({ length: 84 }, () => ({
    x: (rand() - 0.5) * 475,
    y: rand(),
    v: 0.18 + rand() * 0.48,
  }));
  // Scroll several scales of noise through a warmer, widening base.
  const fw = 256,
    fh = 174,
    field = layer(fw, fh),
    image = field.createImageData(fw, fh);
  const grid = Float32Array.from({ length: 65536 }, () => rand());
  function noise(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = i & 255,
      b = (i + 1) & 255,
      m = (j & 255) * 256,
      n = ((j + 1) & 255) * 256;
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    return (
      (grid[m + a] * (1 - u) + grid[m + b] * u) * (1 - v) +
      (grid[n + a] * (1 - u) + grid[n + b] * u) * v
    );
  }
  function burn(t: number) {
    for (let y = 0; y < fh; y++) {
      const v = 1 - y / fh,
        rise = Math.pow(v / (0.55 + 0.18 * level + 0.07 * burst), 1.15),
        sway = 0.033 * Math.sin(9 * v - t * 2);
      for (let x = 0; x < fw; x++) {
        const u = x / fw - 0.5,
          warp = noise(u * 6 + t * 0.32, v * 3 - t * 1.2) - 0.5;
        const xx = u + warp * (0.105 + 0.19 * v) + sway;
        const turbulence =
          0.5 * noise(xx * 13, v * 3.2 - t * 2) +
          0.28 * noise(xx * 28, v * 8 - t * 3.3) +
          0.15 * noise(xx * 62, v * 16 - t * 5) +
          0.07 * noise(xx * 106, v * 36 - t * 8);
        const q = Math.max(
            0,
            (turbulence - 0.45) * 1.58 +
              0.56 -
              rise * 1.18 -
              u * u * 4.6 -
              Math.abs(u) * v * 0.85,
          ),
          k = (y * fw + x) * 4;
        image.data[k] = 255;
        image.data[k + 1] = 38 + q * 425;
        image.data[k + 2] = q * q * 355;
        image.data[k + 3] =
          Math.min(255, q * 1550) *
          Math.min(1, v * 12, (1 - v) * 10, (0.5 - Math.abs(u)) * 19);
      }
    }
    field.putImageData(image, 0, 0);
  }
  return {
    action(key) {
      if (key === "add") add();
      if (key === "heat") {
        level = (level % 3) + 1;
        opt.notify(["", "Low flames", "Steady flames", "High flames"][level]);
      }
    },
    touch(x, y, start) {
      if (start) add();
    },
    draw(t, dt) {
      burst = Math.max(0, burst - dt);
      burn(t);
      c.drawImage(wall.canvas, 0, 0);
      c.save();
      c.translate(cx, floor);
      c.scale(s, s);
      c.globalCompositeOperation = "lighter";
      haze(
        c,
        0,
        -94,
        (460 + 25 * Math.sin(t * 5)) * level ** 0.24,
        "#de3d0566",
      );
      c.drawImage(field.canvas, -340, -420, 680, 420);
      c.globalCompositeOperation = "source-over";
      for (const [x, y, a] of fuels) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.drawImage(log.canvas, -203, -41, 406, 82);
        oval(c, -180, 0, 20, 34, "#35180e", 0.08);
        for (let i = 0; i < 6; i++) {
          const r = 18 - i * 2.9;
          oval(
            c,
            -180 + Math.sin(i),
            1 + i * 0.44,
            r,
            1.7 * r,
            "#703119",
            0.09,
          );
          oval(c, -180, 2 + i * 0.44, r - 1.3, 1.7 * r - 2, "#542312", 0.04);
        }
        stroke(c, -193, 21, -179, 6, 2, "#180905");
        stroke(c, -175, -30, -178, -12, 3, "#1a0a05");
        c.restore();
      }
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.78;
      c.scale(-1, 1);
      c.drawImage(field.canvas, -280, -238, 550, 272);
      c.scale(-1, 1);
      c.globalAlpha = 1;
      sparks.forEach((p, i) => {
        const u = (p.y + t * p.v) % 1;
        if (i > 22 + burst * 30) return;
        const x = p.x * (1 - u * 0.42) + Math.sin(t * 2 + i + u * 7) * 17,
          y = -u * (220 + 260 * p.v) - 43;
        c.globalAlpha = (1 - u) ** 2;
        haze(c, x, y, 7, "#ff751e");
        oval(c, x, y, 1.1, 2.1, "#ffda82");
      });
      c.restore();
    },
  };
};
