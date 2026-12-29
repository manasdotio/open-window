import { useEffect, useState } from "react";
import { saveStorage, storage } from "./preferences";
import { nativeRate } from "./frameRate";

const rates = new Map([
  [0, "Auto"],
  [nativeRate, "Native"],
  [60, "60 FPS · Smooth"],
  [30, "30 FPS · Balanced"],
  [20, "20 FPS · Battery saver"],
  [24, "24 FPS"],
  [15, "15 FPS"],
]);

function readRate() {
  const fps = Number(storage("fps"));
  return rates.has(fps) ? fps : 0;
}

export function useFrameRate() {
  const [fps, setFps] = useState(readRate);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "openwindow.fps" || event.key === null)
        setFps(readRate());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const setting = (
    <label className="frame-rate">
      Scene frame rate
      <select
        value={fps}
        onChange={(event) => {
          setFps(Number(event.target.value));
          saveStorage("fps", event.target.value);
        }}
      >
        {Array.from(rates, ([rate, label]) => (
          <option value={rate} key={rate}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
  return { fps, setting };
}
