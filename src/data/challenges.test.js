import test from "node:test";
import assert from "node:assert/strict";
import { getChallenges, seededRandom } from "./challenges.js";

test("daily challenge layout is stable for a UTC date", () => {
  const morning = getChallenges(new Date("2027-01-01T00:00:00Z"));
  const evening = getChallenges(new Date("2027-01-01T23:59:59Z"));
  const nextDay = getChallenges(new Date("2027-01-02T00:00:00Z"));
  assert.deepEqual(morning[2], evening[2]);
  assert.notDeepEqual(morning[2].layout, nextDay[2].layout);
});

test("seeded challenge randomness reproduces the same sequence", () => {
  const first = seededRandom(20270101);
  const second = seededRandom(20270101);
  assert.deepEqual(Array.from({ length: 5 }, first), Array.from({ length: 5 }, second));
});
