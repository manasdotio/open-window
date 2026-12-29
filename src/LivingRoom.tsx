import { useEffect, useRef, type ReactNode } from "react";
import type { PondState } from "./pond";
import { buildPond } from "./pondHost";
import type { RoomState } from "./room";
import type { RiverState } from "./river";

type SceneHandle = {
  setActive: (active: boolean) => void;
  update?: () => void;
  dispose: () => void;
};

type Kind = "pond" | "cabin" | "river";

type SceneProps = RoomState &
  RiverState &
  PondState & {
    kind: Kind;
    sleeping: boolean;
    onReady: () => void;
    onUnavailable: () => void;
    children?: ReactNode;
  };

const labels: Record<Kind, string> = {
  pond: "Interactive koi pond",
  river: "Interactive 3D river",
  cabin: "Interactive 3D study",
};

export default function SceneLayer(props: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  const current = useRef(props);
  const handle = useRef<SceneHandle | null>(null);
  current.current = props;

  useEffect(() => {
    if (props.sleeping) return;
    const host = ref.current!;
    const read = () => current.current;
    let disposed = false;
    const fallback = () => {
      if (!disposed) current.current.onUnavailable();
    };
    const activate = () => {
      handle.current?.setActive(!document.hidden);
    };
    function attach(
      build: (host: HTMLElement, read: () => SceneProps) => SceneHandle,
    ) {
      if (disposed) return;
      handle.current = build(host, read);
      activate();
      current.current.onReady();
    }
    if (props.kind === "pond")
      handle.current = buildPond(host, read, props.onReady, fallback);
    else {
      host.addEventListener("webglcontextlost", fallback, true);
      const scene =
        props.kind === "river"
          ? import("./river").then((module) => module.buildRiver)
          : import("./room").then((module) => module.buildRoom);
      void scene.then(attach).catch((error) => {
        console.error("Unable to load 3D scene", error);
        fallback();
      });
    }
    document.addEventListener("visibilitychange", activate);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", activate);
      host.removeEventListener("webglcontextlost", fallback, true);
      handle.current?.dispose();
      handle.current = null;
    };
  }, [props.kind, props.sleeping]);

  useEffect(() => {
    handle.current?.update?.();
  }, [
    props.banks,
    props.population,
    props.schools,
    props.rain,
    props.period,
    props.paused,
    props.climate.clarity,
    props.climate.speed,
    props.climate.fps,
    props.climate.season,
    props.climate.aliases,
    props.climate.snow,
    props.climate.live,
  ]);

  return (
    <section
      ref={ref}
      className={`scene scene-${props.kind} active`}
      data-active="true"
      aria-label={labels[props.kind]}
    >
      {props.children}
    </section>
  );
}
