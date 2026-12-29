import { useEffect, useState } from "react";
import { CloudSun } from "lucide-react";
import { readJSON, saveStorage } from "./preferences";
type Place = {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country_code: string;
};
type Conditions = { code: number; day: boolean; temp: number; hour: number };
type Forecast = { city: string; expires: number; conditions: Conditions };
const refreshMs = 15 * 60 * 1000;
export function useWeather() {
  const [place, set] = useState<Place | null>(() => readJSON("city", null));
  const [data, setData] = useState<Conditions | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === "openwindow.city" || event.key === null) {
        setData(null);
        setError(false);
        set(readJSON("city", null));
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!place) return;
    const controller = new AbortController();
    const city = place.latitude + "," + place.longitude;
    let timeout: number;
    function schedule(delay: number) {
      clearTimeout(timeout);
      timeout = window.setTimeout(refresh, delay);
    }
    async function update() {
      if (!place || controller.signal.aborted || document.hidden) return;
      const cached = readJSON<Forecast | null>("forecast", null);
      if (cached?.city === city && cached.expires > Date.now()) {
        setData(cached.conditions);
        setError(false);
        schedule(cached.expires - Date.now());
        return;
      }
      try {
        const url = new URL("https://api.open-meteo.com/v1/forecast");
        url.search = new URLSearchParams({
          latitude: String(place.latitude),
          longitude: String(place.longitude),
          timezone: "auto",
          current: "weather_code,is_day,temperature_2m",
        }).toString();
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw Error();
        const { current } = await res.json();
        if (!Number.isFinite(current?.weather_code)) throw Error();
        if (!controller.signal.aborted) {
          const conditions = {
            code: current.weather_code,
            day: !!current.is_day,
            temp: Math.round(current.temperature_2m),
            hour: Number(current.time.slice(11, 13)),
          };
          const expires = Date.now() + refreshMs;
          saveStorage(
            "forecast",
            JSON.stringify({ city, expires, conditions }),
          );
          setData(conditions);
          setError(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setData(null);
          setError(true);
        }
      }
      if (!controller.signal.aborted) schedule(refreshMs);
    }
    function refresh() {
      if (document.hidden) return;
      // A second visible window can reuse the first one's new forecast.
      if (navigator.locks)
        void navigator.locks.request("openwindow.weather", update);
      else void update();
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [place]);
  const code = data?.code ?? 0;
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const rain = code >= 51 && !snow;
  const label =
    code >= 95
      ? "Thunderstorms"
      : snow
        ? "Snow"
        : rain
          ? "Rain"
          : code >= 45
            ? "Fog"
            : code >= 2
              ? "Cloudy"
              : "Clear";
  function choose(city: Place | null) {
    setData(null);
    setError(false);
    set(city);
    saveStorage("forecast", "null");
    saveStorage("city", JSON.stringify(city));
  }
  return { place, data, choose, error, snow, rain, label };
}
export function Weather({
  weather,
}: {
  weather: ReturnType<typeof useWeather>;
}) {
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState("");
  const { place, data, choose, error, label } = weather;
  async function lookup(form: HTMLFormElement) {
    const q = String(new FormData(form).get("city")).trim();
    if (q.length < 2) return;
    setStatus("Searching…");
    setResults([]);
    try {
      const r = await fetch(
        "https://geocoding-api.open-meteo.com/v1/search?count=4&name=" +
          encodeURIComponent(q),
      );
      if (!r.ok) throw Error();
      const { results = [] } = await r.json();
      setResults(results);
      setStatus(results.length ? "" : "No matching cities.");
    } catch {
      setStatus("City search unavailable. Try again later.");
    }
  }
  return (
    <details>
      <summary>
        <CloudSun />
        Live weather{place ? " · " + place.name : ""}
      </summary>
      {place ? (
        <>
          <p>
            {error
              ? "Weather unavailable. Using scene settings."
              : data
                ? label + " · " + data.temp + "°C"
                : "Checking weather…"}
          </p>
          <button className="master" onClick={() => choose(null)}>
            Turn off sync
          </button>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookup(e.currentTarget);
            }}
          >
            <input
              name="city"
              placeholder="City name"
              aria-label="City name"
              required
              minLength={2}
            />
            <button disabled={status === "Searching…"}>Search</button>
          </form>
          <small role="status">{status}</small>
          {results.map((p) => (
            <button
              key={p.latitude + "," + p.longitude}
              className="space"
              onClick={() => {
                choose(p);
                setResults([]);
              }}
            >
              {[p.name, p.admin1, p.country_code].filter(Boolean).join(", ")}
            </button>
          ))}
        </>
      )}
      <small>
        Match outdoor weather and automatic daylight to a city. Sound stays
        under your control. Weather and city search by{" "}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>
        .
      </small>
    </details>
  );
}
