import { test } from "node:test";
import assert from "node:assert/strict";
import {
  flowers,
  layout,
  progress,
  readCollection,
} from "../src/greenhouseState.ts";
import { isVisibleScene, isScene } from "../src/preferences.ts";

test("River stays valid in stored Spaces but is hidden from the picker", () => {
  assert.equal(isScene("river"), true);
  assert.equal(isVisibleScene("river"), false);
  assert.equal(isVisibleScene("greenhouse"), true);
});

test("only minutes after planting add to watering, capped at bloom", () => {
  const seed = { kind: 0, style: 1, planted: 70, water: 2 };
  assert.equal(progress(seed, 70), 2);
  assert.equal(progress(seed, 75), 7);
  assert.equal(progress(seed, 95), flowers[0].needs);
  assert.equal(progress({ ...seed, kind: -1 }, 95), 0);
});

test("restoring a collection keeps its planting time and rejects invalid pots", () => {
  const saved = readCollection(60, null);
  saved.pots.reverse();
  saved.friends.push(2);
  assert.deepEqual(readCollection(85, structuredClone(saved)), saved);
  saved.pots[0].kind = flowers.length;
  assert.deepEqual(readCollection(85, saved), readCollection(85, null));
});

test("pots fit the bench without overlapping across screen sizes", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [740, 355],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ]) {
    const { pots, width } = layout(w, h);
    for (const [i, p] of pots.entries()) {
      assert.ok(p.x >= width / 2 && p.x <= w - width / 2);
      assert.ok(p.y - width * 1.6 >= 60 && p.y < h - 80);
      for (const other of pots.slice(i + 1)) {
        assert.ok(
          Math.abs(other.x - p.x) >= width ||
            Math.abs(other.y - p.y) >= 1.6 * width,
        );
      }
    }
  }
});
