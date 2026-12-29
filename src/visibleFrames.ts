// Own the pending frame so hiding a tab cancels it, even for a scene
// mounted in a background tab. Timekeeping and audio run independently.
export function visibleFrames(draw: FrameRequestCallback) {
  let frame: number | undefined;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    draw(now);
  }
  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }
  function sync() {
    if (document.hidden) stop();
    else if (frame === undefined) tick(performance.now());
  }
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    stop();
    document.removeEventListener("visibilitychange", sync);
  };
}
