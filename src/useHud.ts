import { useEffect, useState } from "react";
import { readJSON, storage, saveStorage } from "./preferences";

export const defaults = {
  hide: "h",
  sound: "m",
  timer: "t",
  clock: "c",
  fullscreen: "f",
  next: "n",
};
export type Shortcut = keyof typeof defaults;
export function useHud() {
  const [keys, setKeys] = useState(() => ({
    ...defaults,
    ...readJSON<Partial<typeof defaults>>("shortcuts", {}),
  }));
  function bind(action: Shortcut, key: string) {
    const next = { ...keys, [action]: key };
    const previous = (Object.keys(defaults) as Shortcut[]).find(
      (id) => keys[id] === key,
    );
    if (previous) next[previous] = keys[action];
    setKeys(next);
    saveStorage("shortcuts", JSON.stringify(next));
  }
  const [clock, setClock] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [idle, setIdle] = useState(false);
  const [auto, setAuto] = useState(() => storage("autoHide") !== "false");
  const [hints, setHints] = useState(() => storage("hints") !== "false");

  useEffect(() => {
    let timeout: number;
    function wake() {
      clearTimeout(timeout);
      if (document.hidden) return;
      setIdle(false);
      if (auto && !quiet)
        timeout = window.setTimeout(() => setIdle(true), 5000);
    }
    function keyboard(event: KeyboardEvent) {
      wake();
      if (event.key === "Escape") {
        setQuiet(false);
        setClock(false);
      }
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement ||
        event.isComposing
      )
        return;
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.repeat ||
        document.querySelector(":popover-open")
      )
        return;
      const key = event.key.toLowerCase();
      if (key === keys.clock) {
        setClock(!clock);
        setQuiet(false);
        return;
      }
      if (clock) return;
      if (key === keys.hide) setQuiet((q) => !q);
      else
        for (const action of [
          "sound",
          "timer",
          "fullscreen",
          "next",
        ] as const) {
          if (key === keys[action])
            document
              .querySelector<HTMLButtonElement>(
                "[data-shortcut=" + action + "]",
              )
              ?.click();
        }
    }
    const events = [
      "pointermove",
      "pointerdown",
      "pointerup",
      "focusin",
      "wheel",
      "toggle",
      "visibilitychange",
    ];
    events.forEach((type) => document.addEventListener(type, wake, true));
    window.addEventListener("keydown", keyboard);
    wake();
    return () => {
      clearTimeout(timeout);
      events.forEach((type) => document.removeEventListener(type, wake, true));
      window.removeEventListener("keydown", keyboard);
    };
  }, [auto, quiet, clock, keys]);

  function toggleAuto() {
    setAuto(!auto);
    saveStorage("autoHide", String(!auto));
  }
  function toggleHints() {
    setHints(!hints);
    saveStorage("hints", String(!hints));
  }
  return {
    keys,
    bind,
    clock,
    setClock,
    quiet,
    setQuiet,
    idle,
    auto,
    toggleAuto,
    hints,
    toggleHints,
  };
}
