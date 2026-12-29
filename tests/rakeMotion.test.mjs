import test from "node:test";
import assert from "node:assert/strict";
import { rakeMotion } from "../src/rakeMotion.ts";

test("small drags update pressure between furrows and ignore stationary input", () => {
  const move = rakeMotion(0, 0, 0);
  assert.equal(move(0.1, 0, 16, 20), undefined);
  const slow = move(1, 0, 32, 20);
  assert.ok(slow.speed > 0 && slow.speed < 2);
  assert.equal(slow.directionY, 0);
  assert.equal(move(1, 0, 80, 20), undefined);
});

test("steady motion is consistent across sample rates and canvas scales", () => {
  function sweep(interval, scale) {
    const move = rakeMotion(0, 0, 0);
    let motion;
    for (let t = interval; t <= 320; t += interval) {
      motion = move(0, t * 0.2 * scale, t, 20 * scale);
    }
    return motion;
  }
  for (const [interval, scale] of [[8, 1], [16, 2], [32, 1]]) {
    const motion = sweep(interval, scale);
    assert.ok(Math.abs(motion.speed - 10) < 0.01);
    assert.equal(motion.directionY, 1);
  }
});

test("reversing eases pressure and a pause clears the previous direction", () => {
  const move = rakeMotion(0, 0, 0);
  const down = move(0, 20, 80, 20);
  const turn = move(0, 14, 104, 20);
  assert.ok(turn.speed < down.speed * 0.2);
  assert.equal(move(0, 6, 136, 20).directionY, -1);
  const resumed = move(4, 6, 1600, 20);
  assert.equal(resumed.directionY, 0);
  assert.ok(resumed.speed > 2);
});
