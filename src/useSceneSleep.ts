import { useEffect, useState } from "react";
import { releaseAudioCache } from "./audio";

// Stop drawing immediately, but keep graphics for quick tab switches.
// Only suspend renderers, leaving the timer, player and UI state mounted.
export function useSceneSleep() {
  const [sleeping, setSleeping] = useState(() => document.hidden);
  useEffect(() => {
    let timeout: number | undefined;
    function sleep() {
      if (!document.hidden) return;
      releaseAudioCache();
      setSleeping(true);
    }
    function sync() {
      clearTimeout(timeout);
      if (document.hidden) timeout = window.setTimeout(sleep, 120_000);
      else setSleeping(false);
    }
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("freeze", sleep);
    sync();
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("freeze", sleep);
    };
  }, []);
  return sleeping;
}
