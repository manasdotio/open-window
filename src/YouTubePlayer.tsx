import { useEffect, useRef, useState } from "react";

type Player = { playVideo(): void; destroy(): void };
type API = {
  Player: new (
    frame: HTMLIFrameElement,
    options: {
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onError: (event: { data: number }) => void;
        onAutoplayBlocked: () => void;
      };
    },
  ) => Player;
};
declare global {
  interface Window {
    YT?: API;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let pending: Promise<API> | undefined;
function youtube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!pending)
    pending = new Promise<API>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      window.onYouTubeIframeAPIReady = () => {
        if (window.YT?.Player) resolve(window.YT);
      };
      script.onerror = () => {
        pending = undefined;
        script.remove();
        reject(new Error("YouTube API unavailable"));
      };
      document.head.append(script);
    });
  return pending;
}

function explanation(code: number) {
  if (code === 101 || code === 150)
    return "The owner disabled embedded playback. Open the link above to listen.";
  if (code === 100)
    return "This item is private or unavailable. Check access using the link above.";
  if (code === 153)
    return "YouTube couldn't verify this site. Check your browser’s referrer settings or open the link above.";
  return (
    "YouTube couldn't play this here (error " + code + "). Try the link above."
  );
}

export function YouTubePlayer({
  src,
  onPlaying,
}: {
  src: string;
  onPlaying: (value: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const [status, setStatus] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let disposed = false;
    const container = host.current!;
    const url = new URL(src);
    url.searchParams.set("origin", window.location.origin);
    url.searchParams.set("enablejsapi", "1");
    url.searchParams.set("autoplay", "1");
    // Mount the iframe immediately on selection. Native controls remain usable
    // even when a browser extension blocks the JavaScript API.
    const frame = document.createElement("iframe");
    frame.title = "YouTube player";
    frame.height = "200";
    frame.allow = "autoplay; encrypted-media; fullscreen";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = url.href;
    container.replaceChildren(frame);
    setStatus("");
    onPlaying(false);
    let timer = 0;
    function waitForPlayback() {
      clearTimeout(timer);
      timer = window.setTimeout(
        () =>
          setStatus(
            "Playback hasn't started. Try Play or open the link above.",
          ),
        9000,
      );
    }
    waitForPlayback();
    function message(text: string) {
      clearTimeout(timer);
      if (disposed) return;
      onPlaying(false);
      setStatus(text);
    }
    void youtube()
      .then((api) => {
        if (disposed) return;
        player.current = new api.Player(frame, {
          events: {
            onReady: () => {
              if (!disposed) player.current?.playVideo();
            },
            onAutoplayBlocked: () =>
              message("Your browser paused autoplay. Press Play to start."),
            onError: ({ data }) => message(explanation(data)),
            onStateChange: ({ data }) => {
              if (disposed) return;
              if (data === 3) {
                waitForPlayback();
                return;
              }
              if (data === 1 || data === 2 || data === 0) {
                clearTimeout(timer);
                setStatus("");
                onPlaying(data === 1);
              }
            },
          },
        });
      })
      .catch(() =>
        message("Use YouTube’s built-in controls or open the link above."),
      );
    return () => {
      disposed = true;
      clearTimeout(timer);
      player.current?.destroy();
      player.current = null;
      container.replaceChildren();
      onPlaying(false);
    };
  }, [src, attempt, onPlaying]);
  return (
    <>
      <div ref={host} className="yt-frame" />
      {status && (
        <section className="yt-help">
          <span role="status">{status}</span>
          {player.current?.playVideo && (
            <button onClick={() => player.current?.playVideo()}>Play</button>
          )}
          <button onClick={() => retry((n) => n + 1)}>Retry</button>
        </section>
      )}
    </>
  );
}
