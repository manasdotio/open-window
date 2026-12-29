import test from "node:test";
import assert from "node:assert/strict";
import { isRoute, issueTicket, ticketBook } from "../src/journey.ts";
import { isVisibleScene, visibleScenes } from "../src/preferences.ts";

test("Midnight Train replaces the retired scene in the picker", () => {
  assert.equal(visibleScenes.length, 4);
  assert.ok(isVisibleScene("train"));
  assert.equal(isVisibleScene("greenhouse"), false);
  assert.equal(isVisibleScene("river"), false);
});
test("saved tickets validate route, minutes and arrival date", () => {
  assert.ok(isRoute(0));
  for (const route of [null, "1", 1.5, -1, 3])
    assert.equal(isRoute(route), false);
  const ticket = { route: 0, minutes: 25, end: 120000 };
  assert.deepEqual(ticketBook({}), []);
  assert.deepEqual(
    ticketBook([
      null,
      { ...ticket, end: 1e16 },
      { ...ticket, route: 99 },
      { ...ticket, minutes: 0 },
      ticket,
    ]),
    [ticket],
  );
});
test("arrivals are newest first and processing an arrival again is safe", () => {
  const first = { route: 0, minutes: 25, end: 1500000 };
  const second = { route: 2, minutes: 1, end: 1560000 };
  const book = issueTicket([first], second);
  assert.deepEqual(book, [second, first]);
  const saved = ticketBook(JSON.parse(JSON.stringify(book)));
  assert.equal(issueTicket(saved, { ...second }), saved);
});
