import { useEffect, useState } from "react";
import { saveStorage, storage } from "./preferences";

export function NewTabPreference() {
  const [live, setLive] = useState(() => storage("liveTab") === "true");
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "openwindow.liveTab")
        setLive(event.newValue === "true");
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <label>
      Open the last scene on every new tab
      <input
        type="checkbox"
        checked={live}
        onChange={(event) => {
          setLive(event.target.checked);
          saveStorage("liveTab", String(event.target.checked));
        }}
      />
    </label>
  );
}
