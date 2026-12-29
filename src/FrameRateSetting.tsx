import { useEffect, useState } from "react";
import { saveStorage, storage } from "./preferences";

const rates = [0, 15, 24, 30, 60];

function readRate() {
  const fps = Number(storage("fps"));
  return rates.includes(fps) ? fps : 0;
}

export function useFrameRate() {
  const [fps, setFps] = useState(readRate);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "openwindow.fps" || event.key === null) setFps(readRate());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const setting = (
    <label>
      Scene frame rate
      <select
        value={fps}
        onChange={(event) => {
          setFps(Number(event.target.value));
          saveStorage("fps", event.target.value);
        }}
      >
        {rates.map((rate) => (
          <option value={rate} key={rate}>
            {rate ? rate + " FPS" : "Auto"}
          </option>
        ))}
      </select>
    </label>
  );
  return { fps, setting };
}
