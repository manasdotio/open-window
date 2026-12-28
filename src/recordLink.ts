// Only pass media IDs to the providers. Never use a pasted URL as an iframe source.
export function recordLink(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    return;
  const { hostname } = url;
  const pathName = url.pathname.replace(/\/$/, "");
  if (hostname === "open.spotify.com") {
    const match = pathName.match(
      /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist)\/([A-Za-z0-9]{22})\/?$/,
    );
    if (!match) return;
    const [, kind, id] = match;
    return {
      provider: "Spotify",
      kind,
      id,
      href: "https://open.spotify.com/" + kind + "/" + id,
      src: "https://open.spotify.com/embed/" + kind + "/" + id,
    };
  }
  const short = hostname === "youtu.be";
  if (
    !short &&
    ![
      "youtube.com",
      "www.youtube.com",
      "music.youtube.com",
      "m.youtube.com",
    ].includes(hostname)
  )
    return;
  const video = short
    ? pathName.slice(1)
    : pathName === "/watch"
      ? url.searchParams.get("v")
      : null;
  const list = url.searchParams.get("list");
  if (!short && !["/playlist", "/watch"].includes(pathName)) return;
  const validVideo = video && /^[a-zA-Z0-9_-]{11}$/.test(video);
  const validList = list && /^[a-zA-Z0-9_-]{2,150}$/.test(list);
  if (!validVideo && !validList) return;
  const params = new URLSearchParams();
  if (validVideo) params.set("v", video);
  if (validList) params.set("list", list);
  const href =
    "https://" +
    (hostname === "music.youtube.com" ? hostname : "www.youtube.com") +
    (validVideo ? "/watch?" : "/playlist?") +
    params;
  const embed = new URL(
    "https://www.youtube.com/embed" + (validVideo ? "/" + video : ""),
  );
  if (validList) {
    embed.searchParams.set("listType", "playlist");
    embed.searchParams.set("list", list);
  }
  embed.searchParams.set("playsinline", "1");
  return {
    provider: "YouTube",
    kind: validList ? "playlist" : "video",
    id: validList ? list : video!,
    href,
    src: embed.href,
  };
}
