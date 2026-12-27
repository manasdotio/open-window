import { WaterTouch, refract } from "./waterTouch";
import {
  layer,
  oval,
  seeded,
  wash,
  grain,
  stroke,
  type Factory,
} from "./landscape";
export const ocean: Factory = (c, w, h, opt) => {
  const sand = layer(w, h),
    sea = layer(w, h),
    foam = layer(w, 178),
    drawing = layer(w, h),
    r = seeded(45);
  const night = opt.period === "Cozy night",
    gold = opt.period === "Golden hour",
    s = Math.min(w, h) / 730;
  wash(sand, w, h, "#906d55", "#b89a7d", "#e8c998");
  wash(
    sea,
    w,
    h,
    night ? "#0b2941" : "#0a5774",
    "#128996",
    "#58beb2",
    "#b3dcd0",
  );
  for (let i = 0; i < 3200; i++) {
    const x = r() * w,
      y = r() * h;
    oval(
      sea,
      x,
      y,
      r() * 47 * s,
      0.4 + r() * 1.4,
      i % 2 ? "#e5faf327" : "#10457518",
      -0.1 + 0.23 * r(),
    );
    if (i % 3 === 0) oval(sand, x, y, r() * 2.5 * s, 1, "#784c323d", r());
  }
  for (let i = 0; i < 13500; i++) {
    const x = r() * w,
      y = 172 - r() ** 2 * 170;
    oval(
      foam,
      x,
      y,
      1 + r() * 4,
      1 + 3 * r(),
      r() > 0.35 ? "#fff9ed74" : "#ceeae650",
    );
  }
  grain(sand, w, h, 17);
  grain(sea, w, h, 9);
  let px = 0,
    py = 0,
    boost = 0;
  const wake = new WaterTouch(),
    scale = Math.max(s, (w / c.canvas.clientWidth) * 0.78);
  let surface = new Path2D(),
    time = 0,
    wet = false;
  const clear = () => drawing.clearRect(0, 0, w, h);
  return {
    action(key) {
      if (key === "wave") {
        boost = 1;
        clear();
      } else clear();
    },
    touch(x, y, start) {
      const touchingWater = c.isPointInPath(surface, x, y);
      if (touchingWater) wake.touch(x / scale, y / scale, time, start || !wet);
      if (start || wet !== touchingWater) {
        px = x;
        py = y;
      }
      wet = touchingWater;
      if (wet) return;
      stroke(drawing, px, py + 3, x, y + 3, Math.max(7, 11 * s), "#ffe1b8b3");
      stroke(drawing, px, py, x, y, Math.max(6, 10 * s), "#8b623f");
      stroke(drawing, px, py - 2, x, y - 2, Math.max(3, 4 * s), "#57362294");
      px = x;
      py = y;
    },
    draw(t, dt) {
      c.drawImage(sand.canvas, 0, 0);
      if (!dt) boost = 0;
      const phase = t * 0.47,
        amplitude = (1 - Math.cos(phase)) * 0.5;
      const tide =
        h * (0.27 + amplitude * 0.59 + 0.07 * Math.sin(phase * 0.5)) +
        boost * h * 0.76;
      boost = Math.max(0, boost - dt * 0.62);
      const edge = (x: number) =>
        tide +
        h *
          (0.031 * Math.sin(x * 0.014 + t * 0.7) +
            0.018 * Math.sin(x * 0.035 - t) +
            0.086 * (x / w - 0.5) +
            0.006 * Math.sin(x * 0.098 + t * 2.7));
      const water = (surface = new Path2D());
      time = t;
      if (dt) wake.advance(dt);
      else wake.clear();
      water.moveTo(0, -h);
      for (let x = 0; x < w + 5; x += 4) water.lineTo(x, edge(x));
      water.lineTo(w, -h);
      water.closePath();
      drawing.save();
      drawing.globalCompositeOperation = "destination-out";
      drawing.fill(water);
      drawing.restore();
      c.drawImage(drawing.canvas, 0, 0);
      c.save();
      c.translate(0, 24 + 55 * s);
      c.fillStyle = "#58341742";
      c.fill(water);
      c.restore();
      c.save();
      c.clip(water);
      c.globalAlpha = 1 - opt.clarity * 0.32;
      c.drawImage(sea.canvas, 0, 0);
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.136 + i / 3) % 1;
        c.globalAlpha = 0.29 * Math.sin(u * Math.PI);
        for (let x = 0; x < w; x += 3) {
          const height = s * (92 + 46 * Math.sin(t * 0.85 + i * 5 + x * 0.015));
          const crest =
            tide * u +
            (edge(x) - tide) * u +
            Math.sin(i * 3 + t * 0.9 + x * 0.02) * 15 * s;
          c.drawImage(foam.canvas, x, 0, 3, 178, x, crest - height, 3, height);
        }
      }
      c.globalAlpha = 0.72;
      c.lineWidth = 5 * s;
      c.strokeStyle = "#eefcf4";
      c.stroke(water);
      for (let x = 0; x < w; x += 2) {
        const height =
          (63 +
            24 * Math.sin(t + x * 0.018) +
            16 * Math.sin(t * 0.7 - x * 0.034)) *
          s;
        c.drawImage(
          foam.canvas,
          x,
          0,
          2,
          178,
          x,
          edge(x) - height,
          2,
          height + 1,
        );
      }
      refract(c, wake, w, h, scale);
      c.restore();
      if (gold || night) {
        c.fillStyle = night ? "#08193178" : "#ee863747";
        c.fillRect(0, 0, w, h);
      }
    },
  };
};
