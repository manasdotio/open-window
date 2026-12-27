import { useEffect, useRef, type ReactNode } from "react";
import { buildPond, type PondState } from "./pond";
import { buildRoom, type RoomState } from "./room";
import { buildRiver, type RiverState } from "./river";

type SceneHandle = {
  setActive: (active: boolean) => void;
  dispose: () => void;
};

type Kind = "pond" | "cabin" | "river";

type SceneProps = RoomState &
  RiverState &
  PondState & {
    kind: Kind;
    active: boolean;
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
    const host = ref.current!;
    const read = () => current.current;
    const fallback = () => current.current.onUnavailable();
    let built: SceneHandle;
    try {
      built =
        props.kind === "pond"
          ? buildPond(host, read)
          : props.kind === "river"
            ? buildRiver(host, read)
            : buildRoom(host, read);
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("WebGL context")))
        throw error;
      fallback();
      return;
    }
    handle.current = built;
    built.setActive(current.current.active);
    if (props.kind !== "pond") {
      host.addEventListener("webglcontextlost", fallback, true);
    }
    return () => {
      if (props.kind !== "pond") {
        host.removeEventListener("webglcontextlost", fallback, true);
      }
      built.dispose();
      handle.current = null;
    };
  }, [props.kind]);

  useEffect(() => {
    handle.current?.setActive(props.active);
  }, [props.active]);

  return (
    <section
      ref={ref}
      className={`scene scene-${props.kind}${props.active ? " active" : ""}`}
      data-active={props.active}
      inert={!props.active || undefined}
      aria-label={labels[props.kind]}
    >
      {props.children}
    </section>
  );
}
