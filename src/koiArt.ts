import { profile, type Koi, type Point } from "./koi";
import { oval } from "./pondArt";

type Brush = CanvasRenderingContext2D;
const sides = [1, -1];
const shadowInk = "#022d3c";

function tail(c: Brush, fish: Koi, shadow: boolean) {
  const sweep = Math.sin(fish.phase - 5.6) * (0.36 + 0.72 * fish.effort);
  const trail = 0.236 + fish.veil * 0.148;
  const sway = sweep * (0.045 + fish.veil * 0.064);
  const fin = c.createLinearGradient(0, 0, -trail, 0);
  fin.addColorStop(0, fish.fin + "ee");
  fin.addColorStop(0.58, fish.fin + "b8");
  fin.addColorStop(1, fish.fin + "47");
  for (const side of sides) {
    const tip = side * (0.104 + fish.veil * 0.047) + sway;
    c.beginPath();
    c.moveTo(0.033, side * 0.025);
    c.bezierCurveTo(
      -0.055,
      side * 0.027,
      -trail * 0.54,
      tip * 0.9,
      -trail,
      tip,
    );
    c.bezierCurveTo(
      -trail * 0.82,
      tip * 0.22 + sway,
      -trail * 0.52,
      sway * 0.31,
      0,
      -side * 0.013,
    );
    c.fillStyle = shadow ? shadowInk : fin;
    c.fill();
    if (shadow) continue;
    c.strokeStyle = fish.fin + "77";
    c.lineWidth = 0.004;
    for (let j = 0; j < 6; j++) {
      const f = j / 6;
      c.beginPath();
      c.moveTo(-0.006, side * 0.016);
      c.bezierCurveTo(
        -0.071,
        side * 0.024,
        -trail * 0.635,
        tip * (0.72 - 0.48 * f),
        -trail * (0.98 - 0.28 * f),
        tip * (0.99 - 0.78 * f) + sway * f * 0.58,
      );
      c.stroke();
    }
  }
}

export function paintKoi(
  c: Brush,
  fish: Koi,
  shadow = false,
  clearWater = false,
) {
  const { spine, length, depth } = fish;
  const opacity = shadow
    ? (clearWater ? 0.49 : 0.35) - depth * 0.18
    : 1 - depth * 0.44;
  function pose(i: number) {
    const p = spine[i],
      q = spine[i + 1] ?? p,
      prev = spine[i - 1] ?? p;
    c.translate(p.x, p.y);
    c.rotate(Math.atan2(prev.y - q.y, prev.x - q.x));
    c.scale(length, length);
  }
  c.save();
  c.globalAlpha = opacity;
  if (shadow) {
    c.translate(
      length * (0.095 - 0.053 * depth),
      length * (0.137 - 0.08 * depth),
    );
  }
  for (const side of sides) {
    c.save();
    pose(5);
    c.scale(1, side);
    c.rotate(Math.sin(fish.phase * 0.85) * 0.146);
    const reach = 0.165 + fish.veil * 0.092;
    c.beginPath();
    c.moveTo(0.046, 0.073);
    c.bezierCurveTo(0.032, 0.196, -reach * 0.63, 0.245, -reach, 0.206);
    c.quadraticCurveTo(-reach * 0.84, 0.13, -0.046, 0.082);
    c.fillStyle = shadow ? shadowInk : fish.fin + "b9";
    c.fill();
    if (!shadow) {
      c.lineWidth = 0.005;
      c.strokeStyle = fish.fin + "b8";
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(0.016, 0.103);
        c.quadraticCurveTo(
          -0.04,
          0.14,
          -reach * (0.92 - i * 0.14),
          0.2 - i * 0.006,
        );
        c.stroke();
      }
    }
    c.restore();
    c.save();
    pose(9);
    oval(
      c,
      -0.044,
      side * 0.073,
      0.075,
      0.028,
      shadow ? shadowInk : fish.fin + "ad",
      -side * 0.58,
    );
    c.restore();
  }
  c.save();
  pose(14);
  tail(c, fish, shadow);
  c.restore();
  const border: Point[] = [];
  for (const side of sides) {
    for (let j = 0; j < profile.length; j++) {
      const i = side === 1 ? j : profile.length - 1 - j;
      const p = spine[i],
        q = spine[i + 1] ?? p,
        prev = spine[i - 1] ?? p;
      const a = Math.atan2(prev.y - q.y, prev.x - q.x);
      border.push({
        x: p.x - Math.sin(a) * profile[i] * length * side,
        y: p.y + Math.cos(a) * profile[i] * length * side,
      });
    }
  }
  c.beginPath();
  c.moveTo(spine[0].x, spine[0].y);
  border.forEach((p, i) => {
    const q = border[(i + 1) % border.length];
    c.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  });
  c.closePath();
  c.fillStyle = shadow ? shadowInk : fish.color;
  c.fill();
  if (shadow) {
    c.restore();
    return;
  }
  c.save();
  c.clip();
  for (const { joint, offset, radius: r, color } of fish.spots) {
    c.save();
    pose(joint);
    oval(c, 0, offset, r, r * 0.94, color, joint);
    if (joint !== 2) {
      oval(c, -0.56 * r, offset + 0.34 * r, 0.77 * r, r * 0.65, color);
      oval(c, 0.59 * r, offset - 0.42 * r, 0.67 * r, r * 0.61, color);
    }
    c.restore();
  }
  // Overlapping scale edges catch light in a narrow band as the back rolls.
  const sheen = Math.sin(fish.phase * 0.55) * 0.54;
  c.lineWidth = 0.004;
  for (let i = 4; i < 13; i++) {
    c.save();
    pose(i);
    for (let j = -2; j <= 2; j++) {
      const v = (j + 0.5 * (i % 2)) * 0.37;
      c.globalAlpha =
        (0.12 + 0.36 * Math.exp(-((v - sheen) ** 2) * 11)) * opacity;
      c.beginPath();
      c.arc(0, profile[i] * v, 0.023, 1.88, 4.39);
      c.strokeStyle = fish.fin;
      c.lineWidth = 0.004;
      c.stroke();
    }
    c.restore();
  }
  c.save();
  pose(4);
  const tint = c.createLinearGradient(0, -0.123, 0, 0.123);
  tint.addColorStop(0, "#662e393e");
  tint.addColorStop(0.32, "#fff4c939");
  tint.addColorStop(0.52, "#ffffff00");
  tint.addColorStop(1, "#6827355b");
  c.fillStyle = tint;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  c.restore();
  c.save();
  pose(1);
  for (const side of sides) {
    oval(c, -0.026, side * 0.087, 0.021, 0.018, "#422c27");
    oval(c, -0.023, side * 0.088, 0.015, 0.013, "#0c1c29");
    oval(c, -0.017, side * 0.086, 0.006, 0.006, "white");
    c.strokeStyle = fish.fin;
    c.lineWidth = 0.005;
    c.beginPath();
    c.moveTo(0.041, side * 0.05);
    c.quadraticCurveTo(0.043, side * 0.089, -0.009, side * 0.12);
    c.stroke();
    c.strokeStyle = "#6728204a";
    c.lineWidth = 0.006;
    c.beginPath();
    c.moveTo(-0.107, side * 0.059);
    c.quadraticCurveTo(-0.166, side * 0.084, -0.13, side * 0.113);
    c.stroke();
  }
  if (fish.eaten > 0.9) oval(c, 0.05, 0, 0.017, 0.031, "#78443e");
  c.restore();
  c.save();
  pose(6);
  c.rotate(sheen * 0.13);
  c.beginPath();
  c.moveTo(0.085, 0);
  c.quadraticCurveTo(-0.046, -0.042, -0.256, -0.007);
  c.quadraticCurveTo(-0.088, 0.012, 0.085, 0);
  c.fillStyle = fish.fin + "9c";
  c.fill();
  c.restore();
  c.restore();
}
