import { test } from "node:test";
import assert from "node:assert/strict";
import { periodWindows, type CycleOptions } from "../../../lib/credits/reset.ts";
import { daysUntil, inDays, nextReset, toUse } from "./totals.ts";

const now = new Date(2026, 11, 27, 17);

function slots(o: Pick<CycleOptions, "period" | "resetBasis" | "anniversaryMonth" | "anniversaryDay">, used: Record<number, number> = {}, on = now) {
  const windows = periodWindows({ ...o, on });
  return { windows, used: windows.map((_, i) => used[i] ?? 0), offered: windows.map(() => true) };
}

test("months that have passed are not left to use", () => {
  const s = slots({ period: "monthly", resetBasis: "calendar" });
  assert.deepEqual(toUse(s, 10, now), { left: 10, open: { index: 11, left: 10, days: 5 } });
  const march = new Date(2026, 2, 1);
  assert.equal(toUse(slots({ period: "monthly", resetBasis: "calendar" }, {}, march), 10, march).left, 100);
});

test("part used leaves the rest, to the cent", () => {
  const s = slots({ period: "monthly", resetBasis: "calendar" }, { 11: 5.1 });
  assert.equal(toUse(s, 12.95, now).open?.left, 7.85);
});

test("a credit used in full has nothing left", () => {
  const s = slots({ period: "annual", resetBasis: "calendar" }, { 0: 300 });
  assert.deepEqual(toUse(s, 300, now), { left: 0, open: { index: 0, left: 0, days: 5 } });
});

test("an anniversary credit counts to its own reset day", () => {
  const s = slots({ period: "annual", resetBasis: "anniversary", anniversaryMonth: 1, anniversaryDay: 10 });
  assert.equal(toUse(s, 300, now).open?.days, 14);
});

test("a limited-time credit counts to its last day, then is gone", () => {
  const s = slots({ period: "annual", resetBasis: "calendar" });
  assert.equal(toUse(s, 100, now, "2026-12-28").open?.days, 2);
  assert.deepEqual(toUse(s, 100, now, "2026-12-26"), { left: 0, open: null });
});

test("days are calendar days, across a clock change and at midnight", () => {
  assert.equal(daysUntil(new Date(2026, 11, 28), new Date(2026, 11, 27, 23, 59)), 1);
  assert.equal(daysUntil(new Date(2026, 10, 5), new Date(2026, 9, 31)), 5);
  assert.equal(daysUntil(new Date(2026, 3, 1), new Date(2026, 2, 1)), 31);
});

test("the next reset adds up only what resets that day", () => {
  const month = toUse(slots({ period: "monthly", resetBasis: "calendar" }), 10, now);
  const used = toUse(slots({ period: "monthly", resetBasis: "calendar" }, { 11: 15 }), 15, now);
  const later = toUse(slots({ period: "annual", resetBasis: "anniversary", anniversaryMonth: 3 }), 300, now);
  assert.deepEqual(
    nextReset([{ name: "A", use: month }, { name: "B", use: used }, { name: "C", use: later }, { name: "D", use: month }]),
    { days: 5, left: 20, names: ["A", "D"] },
  );
  assert.equal(nextReset([{ name: "B", use: used }]), null);
});

test("how soon, in words", () => {
  assert.deepEqual([0, 1, 5].map(inDays), ["today", "tomorrow", "in 5 days"]);
});
