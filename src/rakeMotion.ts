// Follow the hand independently of the distance between rendered furrows.
// Filtering the velocity vector lets pressure ease off through a reversal.
export function rakeMotion(x: number, y: number, time: number) {
  let vx = 0,
    vy = 0;
  return (nextX: number, nextY: number, now: number, pitch: number) => {
    const dx = nextX - x,
      dy = nextY - y;
    const elapsed = now - time;
    if (elapsed < 4 || Math.hypot(dx, dy) < pitch * 0.025) return;

    // A pause shouldn't dilute the first movement of a new sweep.
    const dt = Math.min(85, elapsed) / 1000;
    const weight = elapsed > 120 ? 1 : 1 - Math.exp(-dt / 0.035);
    vx += (dx / dt - vx) * weight;
    vy += (dy / dt - vy) * weight;
    x = nextX;
    y = nextY;
    time = now;

    const speed = Math.hypot(vx, vy);
    return {
      speed: speed / pitch,
      // Fade directional changes near a standstill to avoid pitch wobble.
      directionY: vy / Math.max(pitch, speed),
    };
  };
}
