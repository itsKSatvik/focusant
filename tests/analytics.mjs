import assert from "node:assert/strict";
import test from "node:test";
import {
  analyze,
  calendar,
  dayCounts,
  dayKey,
  practice,
  records,
  streaks,
} from "../src/data.ts";
const problem = (id) => ({
  id,
  name: id,
  rating: 1000,
  tags: ["greedy"],
  url: "https://codeforces.com/problemset/problem/" + id,
  contest: "10",
});
const fixture = ["10/A", "10/B", "10/C", "10/D"].map(problem);
const log = (id, p, t, verdict) => ({
  id,
  problem: p,
  time: t,
  verdict,
  official: true,
});
const start = Date.UTC(2026, 11, 4, 18, 29) / 1000;
const rows = records({
  sources: {
    catalog: { data: fixture },
    acActivity: { data: null },
    cfActivity: {
      data: {
        problems: fixture.slice(0, 3),
        submissions: [
          log(1, "10/A", start, "WRONG_ANSWER"),
          log(2, "10/A", start + 60, "OK"),
          log(3, "10/A", start + 120, "OK"),
          log(4, "10/B", start + 150, "WRONG_ANSWER"),
          log(5, "10/C", start + 200, "WRONG_ANSWER"),
        ],
      },
    },
  },
});
test("repeat accepts give one first solve in India time", () => {
  assert.equal(dayKey(start, "Asia/Kolkata"), "2026-12-04");
  assert.deepEqual([...dayCounts(rows, "Asia/Kolkata")], [["2026-12-05", 1]]);
  assert.equal(rows[0].first, false);
});
test("zero observations do not become weakness, even with a rich catalog", () => {
  const t = analyze([], fixture, 1000, {}).find((t) => t.tag === "greedy");
  assert.equal(t.status, "Unassessed");
});
test("retries stay eligible and accepted problems never return", () => {
  const topics = analyze(rows, fixture, 1000, {});
  assert.equal(topics.find((t) => t.tag === "greedy").status, "Needs practice");
  const picks = practice(topics, rows);
  assert.equal(picks[0].retry, true);
  assert.ok(picks.every((p) => p.problem.id !== "10/A"));
});
test("current streak includes yesterday until the current local day ends", () => {
  const counts = new Map([
    ["2026-12-03", 1],
    ["2026-12-04", 3],
  ]);
  assert.deepEqual(streaks(counts, "2026-12-05"), { current: 2, longest: 2 });
  assert.deepEqual(streaks(counts, "2026-12-06"), { current: 0, longest: 2 });
});
test("calendar IDs repeat, UTC times survive zones, UTF-8 lines fold at 75 bytes", () => {
  const event = {
    platform: "AtCoder",
    id: "abc1",
    start,
    duration: 600,
    name: "A, B; " + "長".repeat(100),
    url: "https://atcoder.jp/contests/abc1",
  };
  const file = calendar([event], start);
  assert.match(file, /UID:AtCoder-abc1@algotrail/);
  assert.match(file, /DTEND:20261204T183900Z/);
  assert.ok(file.includes("A\\, B\\;"));
  assert.ok(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
});
