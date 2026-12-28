import { test } from "node:test";
import assert from "node:assert/strict";
import { recordLink } from "../src/recordLink.ts";

test("Spotify share links drop tracking and language prefixes", () => {
  const id = "1234567890123456789012";
  for (const type of ["track", "playlist", "album"]) {
    const item = recordLink(
      "https://open.spotify.com/intl-en/" + type + "/" + id + "?si=test",
    );
    assert.equal(item.src, "https://open.spotify.com/embed/" + type + "/" + id);
    assert.deepEqual(recordLink(item.href), item);
  }
});
test("YouTube Music links retain the playlist and starting video", () => {
  const playlist = "PLexample12345";
  const video = "abcdefghijk";
  const base = "https://www.youtube.com/embed";
  const music = "https://music.youtube.com/";
  assert.equal(
    recordLink(music + "playlist?list=" + playlist).src,
    base + "?listType=playlist&list=" + playlist + "&playsinline=1",
  );
  assert.equal(
    recordLink(music + "watch?v=" + video + "&list=" + playlist).src,
    base +
      "/" +
      video +
      "?listType=playlist&list=" +
      playlist +
      "&playsinline=1",
  );
  assert.equal(
    recordLink("https://youtu.be/" + video + "?si=abc").src,
    base + "/" + video + "?playsinline=1",
  );
});
test("previously saved music links and shared links resolve to the same player", () => {
  const share = recordLink(
    "https://music.youtube.com/playlist/?list=PLexample12345&si=abc",
  );
  assert.equal(
    share.href,
    "https://music.youtube.com/playlist?list=PLexample12345",
  );
  assert.deepEqual(recordLink(share.href), share);
});
test("invalid links never become players", () => {
  for (const url of [
    "not a link",
    "javascript:alert(1)",
    "https://youtube.com.example.com/watch?v=abcdefghijk",
    "https://open.spotify.com/track/short",
    "https://music.youtube.com/playlist?list=bad%2Fidentifier",
    "https://example.com@youtube.com/watch?v=abcdefghijk",
  ]) {
    assert.equal(recordLink(url), undefined);
  }
});
