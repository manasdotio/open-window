import { oval, seeded } from "./pondArt";
import type { Koi, Point } from "./koi";

const colors = [
  ["#f69a26", "#fff2a4", "#ffbc5b"],
  ["#a2cbd2", "#fffde7", "#d8ffff"],
  ["#ef7052", "#ffcf99", "#ffa990"],
];

export function makeShoals(w: number, h: number, scale: number) {
  const rand = seeded(831);
  const groups = colors.map((palette, g) => {
    const cx = w * [0.34, 0.69, 0.43][g],
      cy = h * [0.44, 0.36, 0.71][g];
    const members = Array.from({ length: (w < 550 ? 9 : 14) - g }, (_, i) => {
      const phase = i * 2.4,
        spread = scale * Math.sqrt(i) * 14;
      return {
        x: cx + spread * Math.cos(phase),
        y: cy + spread * Math.sin(phase),
        angle: g * 2.2 + rand() * 0.4,
        speed: 42 * scale,
        phase,
        alert: 0,
        tempo: 0.81 + rand() * 0.42,
        turnRate: 0,
        depth: rand(),
        size: scale * (0.79 + rand() * 0.4),
      };
    });
    return {
      members,
      palette,
      goalX: w * [0.73, 0.88, 0.08][g],
      goalY: h * [0.52, 0.08, 0.91][g],
      leave: Infinity,
      corner: g,
      visits: 0,
    };
  });
  function move(
    count: number,
    time: number,
    dt: number,
    koi: Koi[],
    disturbance?: Point,
  ) {
    for (let g = 0; g < count; g++) {
      const group = groups[g];
      const { members } = group;
      const t = time * (0.103 + g * 0.019) + g * 2.4;
      // The shoal drifts between feeding grounds, including the margins.
      let cx = 0,
        cy = 0,
        vx = 0,
        vy = 0;
      for (const f of members) {
        cx += f.x;
        cy += f.y;
        vx += Math.cos(f.angle);
        vy += Math.sin(f.angle);
      }
      cx /= members.length;
      cy /= members.length;
      vx /= members.length;
      vy /= members.length;
      if (
        group.leave === Infinity &&
        Math.hypot(group.goalX - cx, group.goalY - cy) < 72 * scale
      )
        group.leave = time + 1.5 + rand() * 3;
      if (time > group.leave) {
        group.visits++;
        if (group.visits % 2) {
          group.corner = (group.corner + (rand() < 0.5 ? 1 : 3)) % 4;
          const inset = scale * (30 + rand() * 29);
          group.goalX = group.corner % 2 ? w - inset : inset;
          group.goalY = group.corner < 2 ? inset : h - inset;
        } else {
          group.goalX = w * (0.2 + 0.6 * rand());
          group.goalY = h * (0.2 + 0.6 * rand());
        }
        group.leave = Infinity;
      }
      const goalX = group.goalX + Math.sin(2.4 * t) * scale * 24;
      const goalY = group.goalY + Math.cos(3 * t) * scale * 24;
      for (const f of members) {
        const d = Math.hypot(goalX - f.x, goalY - f.y) || 1;
        const home = Math.hypot(cx - f.x, cy - f.y);
        const regroup =
          Math.min(1.5, Math.max(0, home / scale - 62) / 80) / (home || 1);
        const drive = Math.min(1.13, d / (scale * 70));
        let x = ((goalX - f.x) / d) * drive + vx * 0.17 + (cx - f.x) * regroup;
        let y = ((goalY - f.y) / d) * drive + vy * 0.17 + (cy - f.y) * regroup;
        // Match neighbours within sight, leaving space for individuals
        // to hang back, overtake, or break formation around a larger fish.
        let weight = 0,
          ax = 0,
          ay = 0;
        for (const n of members) {
          if (n === f) continue;
          const dx = n.x - f.x,
            dy = n.y - f.y;
          const distance = Math.hypot(dx, dy) || 1;
          if (distance > 83 * scale) continue;
          const view =
            (dx * Math.cos(f.angle) + dy * Math.sin(f.angle)) / distance;
          const influence = (1 - distance / (83 * scale)) * (0.6 + 0.4 * view);
          const pull = Math.max(0, distance / scale - 32) / distance;
          ax += influence * (Math.cos(n.angle) + dx * pull * 0.055);
          ay += influence * (Math.sin(n.angle) + dy * pull * 0.055);
          weight += influence;
        }
        x += ax / (weight + 0.15);
        y += ay / (weight + 0.15);
        let flee = 0;
        function avoid(p: Point, r: number, force: number) {
          const dx = f.x - p.x,
            dy = f.y - p.y,
            dist = Math.hypot(dx, dy) || 0.01;
          if (dist >= r) return;
          const push = force * (1 - dist / r);
          x += (dx / dist) * push;
          y += (dy / dist) * push;
          if (force > 3) flee = Math.max(flee, 1 - dist / r);
        }
        for (const n of members)
          if (f !== n) avoid(n, (f.size + n.size) * 13, 2.4);
        for (const k of koi) {
          avoid(k, k.length * 0.4, 4.8);
          avoid(k.spine[6], k.length * 0.3, 3.5);
        }
        if (disturbance) avoid(disturbance, 126 * scale, 8);
        f.alert = Math.max(flee, f.alert * Math.exp(-dt * 2.8));
        const edge = scale * 32;
        x +=
          5 * (Math.max(0, 1 - f.x / edge) - Math.max(0, 1 - (w - f.x) / edge));
        y +=
          5 * (Math.max(0, 1 - f.y / edge) - Math.max(0, 1 - (h - f.y) / edge));
        const turn =
          Math.atan2(y, x) + 0.28 * Math.sin(f.phase * 0.23) - f.angle;
        const error = Math.atan2(Math.sin(turn), Math.cos(turn));
        const limit = 3.7 + f.alert * 10;
        f.turnRate +=
          (Math.max(-limit, Math.min(limit, error * (4 + f.alert * 7))) -
            f.turnRate) *
          (1 - Math.exp(-dt * (8 + f.alert * 14)));
        f.angle += dt * f.turnRate;
        const pace =
          scale *
          (24 +
            g * 3 +
            10 * Math.sin(t * 5 + g) +
            32 * Math.max(0, Math.cos(time * f.tempo * 3 + f.depth * 8)) ** 3 +
            Math.min(32, (home / scale) * 0.24) +
            f.alert * 142) *
          f.tempo *
          (1 - 0.62 * Math.min(1, Math.abs(error) / 2));
        f.speed += (pace - f.speed) * (1 - Math.exp(-dt * 6));
        f.phase += dt * (5 + (f.speed / scale) * 0.24);
        f.x = Math.max(0, Math.min(w, f.x + dt * f.speed * Math.cos(f.angle)));
        f.y = Math.max(0, Math.min(h, f.y + dt * f.speed * Math.sin(f.angle)));
      }
    }
  }
  function paint(c: CanvasRenderingContext2D, count: number) {
    c.save();
    for (let g = 0; g < count; g++) {
      const { members, palette } = groups[g];
      for (const f of members) {
        oval(
          c,
          f.x + 3 * scale,
          f.y + 6 * scale,
          9 * f.size,
          2.5 * f.size,
          "#052f3866",
          f.angle,
        );
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.angle);
        c.scale(f.size, f.size);
        const sway =
          (1.3 + Math.min(2.4, (f.speed / scale) * 0.03)) * Math.sin(f.phase) -
          f.turnRate * 0.38;
        c.globalAlpha = 0.78;
        c.fillStyle = palette[2];
        c.beginPath();
        c.moveTo(-4, 0);
        c.lineTo(-13, sway - 3);
        c.lineTo(-11, sway);
        c.lineTo(-13, sway + 3);
        c.fill();
        c.globalAlpha = 0.88 - 0.24 * f.depth;
        c.fillStyle = palette[0];
        c.beginPath();
        c.moveTo(-10, sway * 0.67);
        c.bezierCurveTo(-4, -2, 6, -5.5, 7.5, 0);
        c.bezierCurveTo(6, 4.6, -4, 2.7, -10, sway * 0.67);
        c.fill();
        c.globalAlpha = 0.45 + 0.44 * Math.cos(f.angle + f.phase * 0.12) ** 2;
        oval(c, 1, -0.65, 4.9, 0.8, palette[1]);
        oval(c, 4.8, -1, 0.74, 0.74, "#24382e");
        c.restore();
      }
    }
    c.restore();
  }
  return { move, paint };
}
