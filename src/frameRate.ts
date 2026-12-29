export const nativeRate = -1;

// Track a deadline rather than rounding each interval to a whole number of
// screen refreshes. For example, 24 fps on a 60 Hz screen alternates 2 and 3.
export function frameLimiter() {
  let next = 0;
  let rate = 0;
  return (now: number, fps: number) => {
    if (fps === nativeRate) {
      rate = nativeRate;
      return true;
    }
    const interval = 1000 / fps;
    if (rate !== fps || now >= next + interval) {
      rate = fps;
      next = now;
    }
    if (now + 0.5 < next) return false;
    next += interval;
    return true;
  };
}
