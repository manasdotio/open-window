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
// Each edge is undirected. The player can trace the figures from either end.
const figures = [
  {
    name: "Cassiopeia",
    points: [
      [-0.83, -0.19],
      [-0.42, 0.29],
      [-0.1, -0.18],
      [0.36, 0.22],
      [0.85, -0.37],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    name: "Orion",
    points: [
      [-0.47, -0.56],
      [0.35, -0.49],
      [0.04, -0.76],
      [-0.18, 0.08],
      [0, 0.03],
      [0.18, -0.02],
      [-0.37, 0.7],
      [0.43, 0.6],
    ],
    edges: [
      [0, 2],
      [2, 1],
      [0, 3],
      [1, 5],
      [3, 4],
      [4, 5],
      [3, 6],
      [5, 7],
    ],
  },
  {
    name: "Cygnus",
    points: [
      [-0.36, -0.68],
      [-0.12, -0.19],
      [0.13, 0.25],
      [0.4, 0.72],
      [-0.49, 0.03],
      [-0.84, 0.37],
      [0.34, -0.38],
      [0.8, -0.44],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [1, 4],
      [4, 5],
      [1, 6],
      [6, 7],
    ],
  },
];
export const stars: Factory = (c, w, h, opt) => {
  const sky = layer(w, h),
    rand = seeded(882),
    s = Math.min(w * 0.44, h * 0.38);
  wash(
    sky,
    w,
    h,
    "#050919",
    "#111b3e",
    opt.period === "Golden hour" ? "#a76365" : "#41547b",
  );
  for (let i = 0; i < 220; i++) {
    const x = w * rand(),
      y = h * (0.13 + (0.6 * x) / w + (rand() + rand() - 1) * 0.32);
    haze(
      sky,
      x,
      y,
      s * (0.03 + 0.35 * rand()),
      i % 2 ? "#73549612" : "#5fbed314",
    );
  }
  for (let i = 0; i < 6200; i++) {
    const x = rand() * w,
      y =
        i % 3
          ? rand() * h
          : h * (0.13 + (0.6 * x) / w + (rand() + rand() - 1) * 0.21);
    sky.globalAlpha = 0.19 + rand() * 0.69;
    const r = rand() ** 6 * 1.1 + 0.24;
    oval(sky, x, y, r, r, i % 5 ? "#deebff" : "#ffd6bc");
  }
  sky.globalAlpha = 1;
  for (let n = 0; n < 3; n++)
    for (let x = 0; x < w; x++) {
      const y =
        h *
        (0.82 +
          0.06 * n +
          0.041 * Math.sin(x * 0.009 + n * 2) +
          0.025 * Math.sin(x * 0.018 + n) +
          0.005 * rand());
      sky.fillStyle = ["#19203c", "#0a1124", "#030917"][n];
      sky.fillRect(x, y, 1, h - y);
    }
  grain(sky, w, h, 6);
  let index = 0,
    last = -1,
    hint = false,
    completed = false;
  const lines = new Set<number>();
  const pos = (i: number) => {
    const [x, y] = figures[index].points[i];
    return [w * 0.5 + x * s, h * 0.465 + y * s];
  };
  function reset() {
    last = -1;
    completed = false;
    lines.clear();
  }
  return {
    action(key) {
      if (key === "guide") {
        hint = !hint;
        return;
      }
      if (key === "next") index = (index + 1) % figures.length;
      reset();
    },
    touch(x, y, start) {
      const f = figures[index],
        i = f.points.findIndex((_, j) => {
          const [px, py] = pos(j);
          return Math.hypot(px - x, py - y) < Math.min(27, s * 0.088 + 6);
        });
      if (i === -1) {
        if (start) last = -1;
        return;
      }
      if (last === i || completed) return;
      const e = f.edges.findIndex(
        (edge) => edge.includes(last) && edge.includes(i),
      );
      if (e >= 0) lines.add(e);
      last = i;
      if (lines.size === f.edges.length) {
        completed = true;
        opt.notify(f.name + " discovered");
      }
    },
    draw(t) {
      c.drawImage(sky.canvas, 0, 0);
      const f = figures[index];
      f.edges.forEach(([a, b], i) => {
        if (!lines.has(i) && !hint) return;
        const [x, y] = pos(a),
          [xx, yy] = pos(b);
        stroke(
          c,
          x,
          y,
          xx,
          yy,
          lines.has(i) ? 1.8 : 1,
          lines.has(i) ? "#ffe6b9" : "#cad9fc58",
        );
      });
      f.points.forEach((p, i) => {
        const [x, y] = pos(i);
        haze(
          c,
          x,
          y,
          26 + 5 * Math.sin(t * 1.72 + i),
          completed || i === last ? "#ffdd9bd9" : "#b0dbffb8",
        );
        stroke(c, x - 6, y, x + 6, y, 1, "#e7faffbd");
        stroke(c, x, y - 8, x, y + 8, 1, "#e7faffbd");
        oval(c, x, y, 3.1, 3.1, "#fffcef");
        if (last === i && !completed) {
          c.strokeStyle = "#ffdf93";
          c.beginPath();
          c.arc(x, y, 12, 0, Math.PI * 2);
          c.stroke();
        }
      });
      const u = (t + 9) % 25;
      if (u < 1.1) {
        c.globalAlpha = Math.sin((Math.PI * u) / 1.1);
        stroke(
          c,
          w * (0.12 + u * 0.44),
          h * (0.1 + u * 0.26),
          w * (0.19 + u * 0.44),
          h * (0.14 + u * 0.26),
          1.2,
          "#fffde6",
        );
        c.globalAlpha = 1;
      }
      c.textAlign = "center";
      c.fillStyle = "#faefd6";
      c.font = "17px Georgia";
      c.fillText(
        completed
          ? f.name
          : lines.size + " / " + f.edges.length + " connections",
        w * 0.5,
        h * 0.15 + 14,
      );
    },
  };
};
