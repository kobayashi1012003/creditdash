import { test } from "node:test";
import assert from "node:assert/strict";
import { creditDemoPlan, demoDay, heroUsed } from "./demo-day.ts";

test("days left count today, as the Tracker does", () => {
  assert.equal(demoDay("2026-12-10").daysLeft, 22);
  assert.equal(demoDay("2026-12-31").daysLeft, 1);
  assert.equal(demoDay("2028-02-01").daysLeft, 29);
  assert.deepEqual([demoDay("2026-06-30").half, demoDay("2026-07-01").half], [0, 1]);
});

test("every month gives a demo that ends on that month and never past it", () => {
  for (let now = 0; now < 12; now++) {
    const home = creditDemoPlan(now);
    assert.ok(home.steps.length >= 3, `month ${now} has steps`);
    assert.ok(home.steps.every(([row, m]) => m <= now && m >= home.through[row]));
    for (const row of [0, 1, 2]) assert.ok(home.steps.some(([r, m]) => r === row && m === now));

    assert.ok(heroUsed("monthly", 3, now, 0) <= now);
  }
});
