import { buildPond, type PondState } from "./pond";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { buildRoom, type RoomState } from "./room";
import { buildRiver, type RiverState } from "./river";

type SceneProps = RoomState &
  RiverState &
  PondState & {
    pond: boolean;
    river: boolean;
    onUnavailable: () => void;
    children: ReactNode;
  };
export default function LivingRoom(props: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  const current = useRef(props);
  current.current = props;
  useLayoutEffect(() => {
    const read = () => current.current;
    if (props.pond) return buildPond(ref.current!, read);
    const host = ref.current!;
    const fallback = () => current.current.onUnavailable();
    let dispose: () => void;
    try {
      dispose = props.river ? buildRiver(host, read) : buildRoom(host, read);
    } catch (error) {
      if (!(error instanceof Error && error.message.includes("WebGL context")))
        throw error;
      fallback();
      return;
    }
    host.addEventListener("webglcontextlost", fallback, true);
    return () => {
      host.removeEventListener("webglcontextlost", fallback, true);
      dispose();
    };
  }, [props.pond, props.river]);
  return (
    <section
      ref={ref}
      className="scene"
      aria-label={
        props.pond
          ? "Interactive koi pond"
          : props.river
            ? "Interactive 3D river"
            : "Interactive 3D study"
      }
    >
      {props.children}
    </section>
  );
}
