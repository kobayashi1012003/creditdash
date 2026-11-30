import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_CHANGES_FROM, unseenChanges } from "./card-changes.ts";

const credits = [
  { id: "a", name: "Dining credit" },
  { id: "b", name: "Hotel credit" },
];
const history = {
  a: [
    { date: "2026-11-01", change: "old" },
    { date: "2026-12-05", change: "dining raised" },
  ],
  b: [{ date: "2026-12-10", change: "hotel renamed" }],
  gone: [{ date: "2026-12-10", change: "a removed credit's own note" }],
};
const card = [{ date: "2026-12-07", change: "fee raised" }];

test("nothing before the dots began is news", () => {
  assert.deepEqual(unseenChanges(credits, { a: [{ date: CARD_CHANGES_FROM, change: "x" }] }, [], undefined), []);
});

test("never opened: everything after the start, newest first, with credit names", () => {
  assert.deepEqual(
    unseenChanges(credits, history, card, undefined).map((c) => [c.date, c.credit ?? null]),
    [
      ["2026-12-10", "Hotel credit"],
      ["2026-12-07", null],
      ["2026-12-05", "Dining credit"],
    ],
  );
});

test("opened since: only later changes", () => {
  assert.deepEqual(
    unseenChanges(credits, history, card, "2026-12-07").map((c) => c.change),
    ["hotel renamed"],
  );
});

test("a seen date before the start still uses the start", () => {
  assert.equal(unseenChanges(credits, history, [], "2020-01-01").length, 2);
});

test("history for credits the card no longer has is ignored", () => {
  assert.ok(!unseenChanges(credits, history, [], undefined).some((c) => c.change.includes("removed")));
});
