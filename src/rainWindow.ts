import {
  layer,
  oval,
  haze,
  seeded,
  grain,
  wash,
  stroke,
  cut,
  type Factory,
} from "./landscape";
export const rainWindow: Factory = (c, w, h, opt) => {
  const random = seeded(246),
    s = Math.min(w, h) / 700;
  const city = layer(w, h),
    fog = layer(w, h),
    film = layer(w, h);
  const night = opt.period === "Cozy night";
  const dawn = opt.period === "Morning light";
  const gold = opt.period === "Golden hour";
  const sky = night
    ? ["#101733", "#555278", "#cb8373"]
    : gold
      ? ["#443963", "#e68b72", "#ffcd90"]
      : dawn
        ? ["#536882", "#e9b6a3", "#ffdfad"]
        : ["#475d71", "#8da6af", "#bfc2ba"];
  wash(city, w, h, ...sky);
  haze(city, w * 0.69, h * 0.42, w * 0.41, night ? "#fbaca073" : "#ffdeaae3");
  const light = night ? "#ffe1a3" : "#fee6ad";
  for (let row = 0; row < 4; row++) {
    let x = -15;
    while (x < w) {
      const width = (29 + random() * 111) * s,
        top = h * (0.32 + row * 0.138 + random() * 0.21);
      city.fillStyle = ["#49557599", "#33425dc7", "#263448", "#152236"][row];
      city.fillRect(x, top, width, h);
      city.fillRect(x + width * 0.17, top - 8 * s, width * 0.34, 10 * s);
      if (random() > 0.71)
        stroke(
          city,
          x + width * 0.28,
          top,
          x + width * 0.28,
          top - 67 * s,
          2 * s,
          "#444958",
        );
      for (let y = top + 13 * s; y < h; y += 18 * s)
        for (let a = x + 8 * s; a < x + width - 4 * s; a += 12 * s) {
          if (random() > 0.29) continue;
          city.fillStyle = random() > 0.35 ? light : "#94d6e8";
          city.globalAlpha = random() * 0.88;
          city.fillRect(a, y, 6 * s, 9 * s);
          city.globalAlpha = 1;
        }
      x += width + random() * 7 * s;
    }
  }
  for (let i = 0; i < 65; i++) {
    const x = random() * w,
      y = (0.65 + random() * 0.36) * h,
      r = (3 + random() ** 3 * 32) * s;
    const tone = ["#ffbb67", "#ff7754", "#a4e3f9", "#fff2c0"][i % 4];
    haze(city, x, y, r * 3.5, tone + "9f");
    oval(city, x, y, r, r, tone + "c5");
  }
  const base = layer(w, h);
  base.filter = "blur(" + Math.max(2, 3.2 * s) + "px)";
  base.drawImage(city.canvas, -6, -6, w + 12, h + 12);
  film.filter = "blur(" + Math.max(7, s * 18) + "px)";
  film.drawImage(city.canvas, -34, -34, w + 68, h + 68);
  film.filter = "none";
  film.fillStyle = night ? "#75899b61" : "#adc0c993";
  film.fillRect(0, 0, w, h);
  grain(film, w, h, 13);
  const fogUp = () => fog.drawImage(film.canvas, 0, 0);
  fogUp();
  const spawn = (inside: boolean) => ({
    x: random() * w,
    y: inside ? random() * h : -10,
    r: (1.2 + random() ** 3 * 6) * s,
    v: 0,
    phase: random() * 100,
  });
  const beads = Array.from(
    { length: Math.min(400, Math.round((w * h) / (s * s * 2300))) },
    () => spawn(true),
  );
  let px = 0,
    py = 0,
    storm = 1;
  return {
    action(key) {
      if (key === "fog") fogUp();
      if (key === "storm") {
        storm = (storm % 3) + 1;
        opt.notify(["", "Light rain", "Steady rain", "Downpour"][storm]);
      }
    },
    touch(x, y, start) {
      if (start) {
        px = x;
        py = y;
      }
      cut(fog, px, py, x, y, Math.max(21, 31 * s));
      for (const d of beads)
        if (Math.hypot(d.x - x, d.y - y) < 19 * s)
          Object.assign(d, spawn(false));
      px = x;
      py = y;
    },
    draw(t, dt) {
      c.drawImage(base.canvas, 0, 0);
      if (dt) {
        fog.globalAlpha = dt * 0.16;
        fogUp();
        fog.globalAlpha = 1;
      }
      c.globalAlpha = 0.84;
      c.drawImage(fog.canvas, 0, 0);
      c.globalAlpha = 1;
      for (let i = 0; i < beads.length; i++) {
        const d = beads[i];
        if (dt) {
          d.r += dt * s * (0.22 + storm * 0.13);
          d.v += (Math.max(0, d.r - 4.8 * s) * 39 - d.v) * Math.min(1, dt * 3);
          const x = d.x,
            y = d.y;
          d.y += d.v * dt;
          d.x += Math.sin(d.y * 0.047 + d.phase) * d.v * dt * 0.12;
          if (d.v > 4) {
            cut(fog, x, y, d.x, d.y, d.r * 0.35);
            for (const other of beads)
              if (
                other !== d &&
                other.y > 0 &&
                Math.abs(other.x - d.x) < d.r + other.r &&
                Math.hypot(other.x - d.x, other.y - d.y) < d.r + other.r
              ) {
                d.r = Math.min(12 * s, Math.cbrt(d.r ** 3 + other.r ** 3));
                Object.assign(other, spawn(false));
              }
          }
          if (d.y > h + 20) Object.assign(d, spawn(false));
        }
        if (d.y < 0) continue;
        const { x, y, r } = d,
          ry = r * (1.16 + Math.min(0.92, d.v / 210));
        oval(c, x, y, r, ry, "#081c3059");
        oval(c, x, y + ry * 0.32, r * 0.8, ry * 0.61, "#c9eaf069");
        oval(
          c,
          x - r * 0.2,
          y - ry * 0.58,
          r * 0.43,
          r * 0.18,
          "#f6ffffde",
          -0.22,
        );
      }
      for (const x of [-4, w * 0.81, w]) {
        c.fillStyle = "#0d182694";
        c.fillRect(x - 7 * s, 0, 14 * s, h);
        c.fillStyle = "#ffffff44";
        c.fillRect(x + 7 * s, 0, 1.5 * s, h);
      }
    },
  };
};
