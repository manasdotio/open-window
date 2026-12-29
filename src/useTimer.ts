import { useEffect, useMemo, useState } from "react";
import { armBell, bell } from "./audio";
import { readJSON, readNumber, storage, saveStorage } from "./preferences";
import { isRoute, issueTicket, routes, ticketBook } from "./journey";

type History = Record<
  string,
  { minutes: number; sessions: number; last: number }
>;
export function localDate(ms: number) {
  const d = new Date(ms);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
type TimerState = {
  end: number;
  left: number;
  rest: boolean;
  route?: number;
  arrived?: number;
};
function loadTimer(duration: number): TimerState {
  try {
    const t = JSON.parse(storage("timer") || "null");
    if (
      t &&
      Number.isFinite(t.end) &&
      t.end >= 0 &&
      Number.isInteger(t.left) &&
      t.left >= 0 &&
      t.left <= 120 * 60
    )
      return {
        end: t.end,
        left: t.left || duration,
        rest: t.rest === true,
        route: isRoute(t.route) ? t.route : undefined,
        arrived: isRoute(t.arrived) ? t.arrived : undefined,
      };
  } catch {}
  return { end: 0, left: duration, rest: false };
}
const format = (n: number) =>
  Math.floor(n / 60)
    .toString()
    .padStart(2, "0") +
  ":" +
  (n % 60).toString().padStart(2, "0");

export function useTimer(
  notify: (message: string) => void,
  trainRoute?: number,
) {
  const [tickets, setTickets] = useState(() =>
    ticketBook(readJSON("tickets", [])),
  );
  const [minutes, setMinutes] = useState(() => readNumber("focus", 25, 1, 120));
  const [breakTime, setBreakTime] = useState(() =>
    readNumber("break", 0, 0, 30),
  );
  const [chime, setChime] = useState(() => storage("chime") === "true");
  const [history, setHistory] = useState(() =>
    readJSON<History>("history", {}),
  );
  const growth = useMemo(
    () => Object.values(history).reduce((sum, day) => sum + day.minutes, 0),
    [history],
  );
  function toggleChime() {
    saveStorage("chime", String(!chime));
    setChime(!chime);
    if (!chime) armBell();
  }
  const duration = minutes * 60;
  const [timer, displayTimer] = useState(() => loadTimer(duration));
  // Only local actions write. Reflecting a storage event must never echo it
  // back to another tab or overwrite a newer pause with an old countdown.
  function setTimer(next: TimerState) {
    saveStorage("timer", JSON.stringify(next));
    displayTimer(next);
  }
  const [now, setNow] = useState(Date.now);
  const left = timer.end
    ? Math.max(0, Math.ceil((timer.end - now) / 1000))
    : timer.left;
  const running = !!timer.end;
  const started =
    running || timer.rest || left !== duration || timer.route !== undefined;
  const label = format(left);

  useEffect(() => {
    // Wake at the next displayed countdown second or local clock minute.
    let id: number;
    function schedule(at: number) {
      const remaining = timer.end - at;
      const delay =
        remaining > 0 ? remaining % 1000 || 1000 : 60000 - (at % 60000);
      id = window.setTimeout(tick, delay);
    }
    function tick() {
      clearTimeout(id);
      const at = Date.now();
      setNow(at);
      schedule(at);
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timer.end]);
  useEffect(() => {
    function sync() {
      const focus = readNumber("focus", 25, 1, 120);
      setMinutes(focus);
      setBreakTime(readNumber("break", 0, 0, 30));
      setChime(storage("chime") === "true");
      setHistory(readJSON<History>("history", {}));
      setTickets(ticketBook(readJSON("tickets", [])));
      displayTimer(loadTimer(focus * 60));
      setNow(Date.now());
    }
    function onStorage(event: StorageEvent) {
      if (
        !event.key ||
        /^openwindow\.(timer|focus|break|chime|history|tickets)$/.test(
          event.key,
        )
      )
        sync();
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) sync();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (timer.end && !left) {
      // A suspended tab can wake up after another tab has finished the session.
      if (storage("timer") !== null && loadTimer(duration).end !== timer.end) {
        displayTimer(loadTimer(duration));
        return;
      }
      const arrival = !timer.rest ? timer.route : undefined;
      const arrived = arrival ?? timer.arrived;
      if (!timer.rest) {
        if (arrival !== undefined) {
          const book = issueTicket(ticketBook(readJSON("tickets", tickets)), {
            route: arrival,
            minutes,
            end: timer.end,
          });
          saveStorage("tickets", JSON.stringify(book));
          setTickets(book);
        }
        const date = localDate(timer.end),
          log = readJSON<History>("history", history);
        const day = log[date] ?? { minutes: 0, sessions: 0, last: 0 };
        if (day.last < timer.end) {
          const next = {
            ...log,
            [date]: {
              minutes: day.minutes + minutes,
              sessions: day.sessions + 1,
              last: timer.end,
            },
          };
          saveStorage("history", JSON.stringify(next));
          setHistory(next);
          if (chime && Date.now() - timer.end < 15000) bell();
        } else setHistory(log);
      }
      const end = timer.end + breakTime * 60000;
      if (!timer.rest && breakTime && end > Date.now()) {
        setTimer({ end, left: breakTime * 60, rest: true, arrived });
        notify(
          arrival !== undefined
            ? "Arrived in " + routes[arrival].to + " · Break started"
            : "Focus complete. Your break has started.",
        );
      } else {
        setTimer({ end: 0, left: duration, rest: false, arrived });
        notify(
          arrival !== undefined
            ? "Arrived in " + routes[arrival].to + " · Ticket saved"
            : timer.rest || breakTime
              ? "Break complete."
              : "Focus complete. Take a break.",
        );
      }
    }
    document.title =
      (timer.end ? (timer.rest ? "Break · " : "") + label + " · " : "") +
      "Open Window";
    if (import.meta.env.MODE === "extension" && window.frameElement)
      window.parent.document.title = document.title;
  }, [left, timer, breakTime, duration, label, notify]);

  function toggle() {
    if (chime) armBell();
    const at = Date.now();
    setNow(at);
    setTimer({
      ...timer,
      route: timer.rest
        ? undefined
        : (timer.route ?? (running ? undefined : trainRoute)),
      arrived: timer.rest ? timer.arrived : undefined,
      end: running ? 0 : at + left * 1000,
      left: running ? Math.max(1, Math.ceil((timer.end - at) / 1000)) : left,
    });
  }
  function reset() {
    setTimer({ end: 0, left: duration, rest: false });
    notify("");
  }
  function changeMinutes(n: number) {
    if (started) return;
    saveStorage("focus", String(n));
    setMinutes(n);
    setTimer({ end: 0, left: n * 60, rest: false });
  }
  function changeBreak(n: number) {
    saveStorage("break", String(n));
    setBreakTime(n);
  }
  return {
    tickets,
    left,
    end: timer.end,
    route: timer.route,
    arrived: timer.arrived,
    joinTrain: () => {
      if (!timer.rest && trainRoute !== undefined)
        setTimer({ ...timer, route: trainRoute });
    },
    chime,
    toggleChime,
    history,
    growth,
    running,
    started,
    label,
    rest: timer.rest,
    now,
    minutes,
    breakTime,
    toggle,
    reset,
    changeMinutes,
    changeBreak,
  };
}
