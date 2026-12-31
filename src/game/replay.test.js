import test from "node:test";
import assert from "node:assert/strict";
import { decodeReplay, encodeReplay, isValidReplay, replayUrl } from "./replay.js";

const sample = {
  version: 1,
  seed: 42,
  challengeId: "open",
  viewport: { width: 480, height: 540 },
  layout: [],
  actions: [
    { type: "place", frame: 12, stickerId: "unit", x: 0.4, y: 0.6, angle: 0 },
    { type: "move", frame: 14, obstacleIndex: 0, x: 0.45, y: 0.62 }
  ]
};

test("replay data round-trips through a share code", () => {
  assert.deepEqual(decodeReplay(encodeReplay(sample)), sample);
});

test("replay URL replaces stale query state and preserves the replay", () => {
  const url = new URL(replayUrl(sample, "https://example.test/game?old=1"));
  assert.equal(url.searchParams.has("old"), false);
  assert.deepEqual(decodeReplay(url.searchParams.get("replay")), sample);
});

test("replay validation rejects unknown stickers, unordered actions, and bad positions", () => {
  assert.equal(isValidReplay({ ...sample, actions: [{ ...sample.actions[0], stickerId: "script" }] }), false);
  assert.equal(isValidReplay({ ...sample, actions: [...sample.actions].reverse() }), false);
  assert.equal(isValidReplay({ ...sample, layout: [{ stickerId: "lint", x: 1.1, y: 0.2, angle: 0 }] }), false);
});

test("invalid replay codes fail explicitly", () => {
  assert.throws(() => decodeReplay("not-a-valid-code!"), /replay link is invalid/i);
});
