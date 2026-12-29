import { useState } from "react";
import {
  Plus,
  X,
  Clock,
  RotateCcw,
  Timer,
  ListChecks,
  Sprout,
  History,
} from "lucide-react";
import { Tree } from "./CanvasWorld";
import { localDate, type useTimer } from "./useTimer";
import { readJSON, saveStorage } from "./preferences";

type Task = { name: string; done: boolean };
export function Focus({
  timer,
  clock,
  season,
  tree,
  setTree,
}: {
  timer: ReturnType<typeof useTimer>;
  clock: () => void;
  season: number;
  tree: number;
  setTree: (n: number) => void;
}) {
  const [tasks, setTasks] = useState(() => readJSON<Task[]>("tasks", []));
  const [draft, setDraft] = useState("");

  function update(next: Task[]) {
    setTasks(next);
    saveStorage("tasks", JSON.stringify(next));
  }
  const today = localDate(timer.now);
  const history = Object.entries(timer.history).sort(([a], [b]) =>
    b.localeCompare(a),
  );
  return (
    <>
      <h3>
        <Timer /> Session
      </h3>
      <div className="settings-group">
        <details>
          <summary>
            <Timer /> Timer settings · {timer.minutes} min
          </summary>
          <label>
            Session length
            <span className="duration">
              <input
                key={timer.minutes}
                type="number"
                min={1}
                max={120}
                defaultValue={timer.minutes}
                disabled={timer.started}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                onBlur={(event) => {
                  const input = event.currentTarget;
                  if (input.validity.valid && input.value)
                    timer.changeMinutes(input.valueAsNumber);
                  else input.value = String(timer.minutes);
                }}
              />{" "}
              min
            </span>
          </label>
          <label>
            Automatic break
            <select
              value={timer.breakTime}
              onChange={(e) => timer.changeBreak(Number(e.target.value))}
            >
              {[0, 5, 10, 15, 20, 30].map((n) => (
                <option key={n} value={n}>
                  {n ? n + " min" : "Off"}
                </option>
              ))}
            </select>
          </label>
          {timer.started && (
            <button className="master" onClick={timer.reset}>
              <RotateCcw />
              Reset timer
            </button>
          )}

          <label>
            Completion chime
            <input
              type="checkbox"
              checked={timer.chime}
              onChange={timer.toggleChime}
            />
          </label>
          <small>Chimes play independently of ambient sound.</small>
        </details>
        <details>
          <summary>
            <History /> Focus history · {timer.history[today]?.minutes ?? 0} min
            today
          </summary>
          {!history.length && (
            <small>Finish a session to record your first day.</small>
          )}
          {history.map(([day, info]) => (
            <div key={day} className="history">
              <time>{day}</time>
              <span>{info.sessions} × focus</span>
              <strong>{info.minutes} min</strong>
            </div>
          ))}
        </details>
        <button className="space" onClick={clock}>
          <Clock />
          Clock screensaver
        </button>
      </div>
      <h3>
        <ListChecks /> Tasks
      </h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          update([...tasks, { name: draft.trim(), done: false }]);
          setDraft("");
        }}
      >
        <input
          placeholder="What are you working on?"
          aria-label="New task"
          value={draft}
          maxLength={120}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button aria-label="Add task" disabled={!draft.trim()}>
          <Plus />
        </button>
      </form>
      {tasks.map((task, i) => (
        <div className="saved task" key={i}>
          <label>
            <input
              type="checkbox"
              checked={task.done}
              onChange={() =>
                update(
                  tasks.map((item, j) =>
                    j === i ? { ...item, done: !item.done } : item,
                  ),
                )
              }
            />
            <span>{task.name}</span>
          </label>
          <button
            aria-label={"Remove " + task.name}
            onClick={() => update(tasks.filter((_, j) => i !== j))}
          >
            <X />
          </button>
        </div>
      ))}
      <h3>
        <Sprout /> My bonsai
      </h3>
      <div className="settings-group">
        <div className="growth">
          <Tree growth={timer.growth} season={season} />
          <span>
            {timer.growth} min of focus
            <small>Each finished session grows your tree.</small>
          </span>
        </div>
        <label>
          Place tree
          <select
            value={tree}
            onChange={(e) => setTree(Number(e.target.value))}
          >
            {["Preview only", "Cabin", "Garden", "Both"].map((n, i) => (
              <option key={i} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
export function ClockFace({ now, close }: { now: number; close: () => void }) {
  const date = new Date(now);
  return (
    <button aria-label="Close clock" className="clock-face" onClick={close}>
      <time>
        {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </time>
      <span>
        {date.toLocaleDateString([], {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </span>
    </button>
  );
}
