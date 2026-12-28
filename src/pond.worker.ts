import { createPond, type PondInput, type PondView } from "./pond";

type Init = { type: "init"; canvas: OffscreenCanvas; view: PondView };
let pond: ReturnType<typeof createPond>;
self.onmessage = ({ data }: MessageEvent<Init | PondInput>) => {
  if (data.type === "init") {
    pond = createPond(data.canvas, data.view, (event) =>
      self.postMessage(event),
    );
  } else pond.input(data);
};
