import test from "node:test";
import assert from "node:assert/strict";
import { frameLimiter, nativeRate } from "../src/frameRate.ts";

test("native follows every refresh and switching caps resets the deadline", () => {
  const due = frameLimiter();
  for (const fps of [20, nativeRate, 60, 30, 24, 15]) {
    let frames = 0;
    for (let i = 0; i < 144; i++) {
      if (due(i * 1000 / 144, fps)) frames++;
    }
    assert.equal(frames, fps === nativeRate ? 144 : fps);
  }
});
