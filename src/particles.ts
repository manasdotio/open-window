import { oval } from "./pondArt";
import type { Climate, SceneName } from "./preferences";
type Brush = CanvasRenderingContext2D;
function maple(c: Brush) {
  c.beginPath();
  c.moveTo(0, 10);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.67,
      r = 17 - Math.abs(i) * 2;
    for (const [off, len] of [
      [-0.32, 6],
      [-0.22, r * 0.74],
      [-0.13, r * 0.64],
      [0, r],
      [0.13, r * 0.64],
      [0.22, r * 0.74],
      [0.32, 6],
    ]) {
      c.lineTo(Math.sin(a + off) * len, -Math.cos(a + off) * len);
    }
  }
  c.closePath();
  c.fill();
  c.strokeStyle = "#58250e88";
  c.lineWidth = 0.8;
  c.beginPath();
  c.moveTo(0, 13);
  c.lineTo(0, -12);
  c.stroke();
}

export function seasonalParticles(rand: () => number) {
  const flecks = Array.from({ length: 130 }, () => ({
    x: rand(),
    y: rand(),
    v: 0.54 + rand(),
    p: rand() * 6.28,
  }));

  return function paint(
    c: Brush,
    w: number,
    h: number,
    t: number,
    {
      season,
      snow,
      rain,
      live,
    }: Pick<Climate, "season" | "snow" | "live"> & { rain: boolean },
    scene: SceneName,
  ) {
    const garden = scene === "garden";
    const snowing = snow || (season === 3 && !live && !rain);
    const count = snowing
      ? 110
      : season === 3
        ? 0
        : garden
          ? 14
          : season === 0
            ? 15
            : season === 2
              ? 10
              : 4;
    for (let i = 0; i < count; i++) {
      const f = flecks[i],
        u = (f.y + t * f.v * 0.043) % 1;
      c.save();
      c.translate(f.x * w + Math.sin(t * 0.5 + f.p) * 31, u * (h + 50) - 25);
      c.rotate(f.p + t * f.v * 0.71);
      c.globalAlpha = Math.sin(Math.PI * u) * 0.8;
      if (snowing) oval(c, 0, 0, 2 * f.v, 2 * f.v, "white");
      else if (season === 2 || garden) {
        c.scale(0.7 * f.v, 0.74 * Math.cos(t + f.p));
        c.fillStyle =
          season === 2 ? "#b4481d" : season === 0 ? "#c67955" : "#70924a";
        maple(c);
      } else oval(c, 0, 0, 4, 2, season === 0 ? "#ffc3da" : "#f7f295");
      c.restore();
    }
    if (rain && (scene === "ocean" || garden)) {
      c.strokeStyle = "#def7ff99";
      c.beginPath();
      for (const f of flecks) {
        const y = ((f.y + t * f.v) % 1) * h;
        c.moveTo(w * f.x, y);
        c.lineTo(w * f.x - 3, y + 16);
      }
      c.stroke();
    }
  };
}
