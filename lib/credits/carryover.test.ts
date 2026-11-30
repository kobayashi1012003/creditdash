import { test } from "node:test";
import assert from "node:assert/strict";
import { planCarryover, yearOfKey, type CarryRule } from "./carryover.ts";
import { CARRY_RULES } from "../../data/credit-carryovers.ts";
import { CARDS } from "../../data/cards.seed.ts";

const rule: CarryRule = {
  id: "edit-split",
  cardId: "csr",
  from: "old",
  to: [
    { id: "a", cap: 250 },
    { id: "b", cap: 250 },
  ],
};

const amounts = (plan: ReturnType<typeof planCarryover>) =>
  Object.fromEntries((plan?.usage ?? []).map((u) => [`${u.creditId}@${u.key}`, u.amount]));

test("a full $500 fills both stays", () => {
  const plan = planCarryover(rule, { old: { "2026": 500 } }, undefined, undefined);
  assert.deepEqual(amounts(plan), { "a@2026": 250, "b@2026": 250 });
  assert.deepEqual(plan?.prefs.carried, ["edit-split", "edit-split:note"]);
});

test("a partial record fills the first stay, then the second", () => {
  assert.deepEqual(amounts(planCarryover(rule, { old: { "2026": 250 } }, undefined, undefined)), { "a@2026": 250 });
  assert.deepEqual(amounts(planCarryover(rule, { old: { "2026": 300.5 } }, undefined, undefined)), {
    "a@2026": 250,
    "b@2026": 50.5,
  });
  assert.deepEqual(amounts(planCarryover(rule, { old: { "2026": 80 } }, undefined, undefined)), { "a@2026": 80 });
});

test("every year carries, past ones included", () => {
  const plan = planCarryover(rule, { old: { "2025": 500, "2026": 100 } }, undefined, undefined);
  assert.deepEqual(amounts(plan), { "a@2025": 250, "b@2025": 250, "a@2026": 100 });
});

test("a period already recorded on the new credits is left as the user set it", () => {
  const plan = planCarryover(rule, { old: { "2026": 500, "2025": 500 }, b: { "2026": 250 } }, undefined, undefined);
  assert.deepEqual(amounts(plan), { "a@2025": 250, "b@2025": 250 });
});

test("never twice: a carried rule does nothing, so a cleared period stays clear", () => {
  assert.equal(planCarryover(rule, { old: { "2026": 500 } }, { carried: ["edit-split"] }, undefined), null);
});

test("nothing to carry, nothing written", () => {
  assert.equal(planCarryover(rule, {}, { hidden: ["other"] }, undefined), null);
});

test("the inputs are never changed", () => {
  const usage = { old: { "2026": 500 } };
  const prefs = { hidden: ["old"], order: ["x", "old", "y"], colors: { old: "mint" } };
  const before = JSON.stringify({ usage, prefs });
  planCarryover(rule, usage, prefs, { old: "Booked Rome" });
  assert.equal(JSON.stringify({ usage, prefs }), before);
});

test("settings follow: hidden, order, colour, auto-fill and its marks, the note", () => {
  const plan = planCarryover(
    rule,
    { old: { "2026": 500 } },
    {
      hidden: ["old"],
      order: ["x", "old", "y"],
      colors: { old: "mint" },
      autofill: { old: { since: "2026-01-01", through: "2026-01-01" } },
      assumed: { old: ["2026"] },
    },
    { old: "Booked Rome" },
  );
  assert.ok(plan);
  // The old id's settings are all still there.
  assert.ok(plan.prefs.hidden?.includes("old"));
  assert.deepEqual(plan.prefs.hidden, ["old", "a", "b"]);
  assert.deepEqual(plan.prefs.order, ["x", "old", "a", "b", "y"]);
  assert.deepEqual(plan.prefs.colors, { old: "mint", a: "mint", b: "mint" });
  assert.deepEqual(Object.keys(plan.prefs.autofill ?? {}), ["old", "a", "b"]);
  assert.deepEqual(plan.prefs.assumed, { old: ["2026"], a: ["2026"], b: ["2026"] });
  assert.deepEqual(plan.note, { to: "a", text: "Booked Rome" });
});

test("a note already on the new credit is not overwritten", () => {
  const plan = planCarryover(rule, { old: { "2026": 10 } }, undefined, { old: "old note", a: "new note" });
  assert.equal(plan?.note, null);
});

// The rules themselves, against the catalog.

test("every carry rule points from a retired credit to live ones on its card", () => {
  const ruleIds = new Set<string>();
  for (const r of CARRY_RULES) {
    assert.ok(!ruleIds.has(r.id), `rule id ${r.id} is used twice`);
    ruleIds.add(r.id);
    const card = CARDS.find((c) => c.id === r.cardId);
    assert.ok(card, `${r.id}: no card ${r.cardId}`);
    const ids = card.credits.map((c) => c.id);
    assert.ok(!ids.includes(r.from), `${r.id}: ${r.from} is still in the catalog`);
    for (const t of r.to) {
      assert.ok(ids.includes(t.id), `${r.id}: ${t.id} is not on ${r.cardId}`);
      assert.equal(card.credits.find((c) => c.id === t.id)?.amount, t.cap, `${r.id}: ${t.id} cap`);
    }
  }
});

test("on Free a note waits, untouched, and carries once notes can be written", () => {
  const first = planCarryover(rule, { old: { "2026": 500 } }, undefined, { old: "Booked Rome" }, false);
  assert.equal(first?.note, null);
  assert.deepEqual(first?.prefs.carried, ["edit-split"]);
  // Later, on Premium: the records are done, only the note moves.
  const later = planCarryover(rule, { old: { "2026": 500 } }, first!.prefs, { old: "Booked Rome" }, true);
  assert.deepEqual(later?.usage, []);
  assert.deepEqual(later?.note, { to: "a", text: "Booked Rome" });
  assert.deepEqual(later?.prefs.carried, ["edit-split", "edit-split:note"]);
  // And never again after that.
  assert.equal(planCarryover(rule, { old: { "2026": 500 } }, later!.prefs, { old: "Booked Rome" }, true), null);
});

test("old period keys find their calendar year", () => {
  assert.equal(yearOfKey("2026"), "2026");
  assert.equal(yearOfKey("2026-H2"), "2026");
  assert.equal(yearOfKey("2026-Q3"), "2026");
  assert.equal(yearOfKey("2026-03"), "2026");
  // November 2025 to October 2026 is mostly 2026; March to February is
  // mostly the year it starts.
  assert.equal(yearOfKey("a2025-11"), "2026");
  assert.equal(yearOfKey("a2026-03"), "2026");
  assert.equal(yearOfKey("a2025-07"), "2026");
  assert.equal(yearOfKey("a2025-06"), "2025");
  assert.equal(yearOfKey("a2025-11:Q2"), "2026");
  assert.equal(yearOfKey("nonsense"), null);
});

test("halves of a year add up into that year's stays", () => {
  const halves: CarryRule = { ...rule, keys: "year" };
  const plan = planCarryover(halves, { old: { "2026-H1": 250, "2026-H2": 250, "2025-H2": 100 } }, undefined, undefined);
  assert.deepEqual(amounts(plan), { "a@2026": 250, "b@2026": 250, "a@2025": 100 });
});

test("an anniversary year lands in the calendar year it mostly covers", () => {
  const single: CarryRule = { id: "tb", cardId: "x", from: "old", keys: "year", to: [{ id: "a", cap: 100 }] };
  const plan = planCarryover(single, { old: { "a2025-11": 100 } }, { assumed: { old: ["a2025-11"] } }, undefined);
  assert.deepEqual(amounts(plan), { "a@2026": 100 });
  assert.deepEqual(plan?.prefs.assumed?.a, ["2026"]);
});

test("a record larger than the new credit fills it, no more", () => {
  const resy: CarryRule = { id: "resy", cardId: "amex-gold", from: "old", to: [{ id: "a", cap: 50 }] };
  assert.deepEqual(amounts(planCarryover(resy, { old: { "2026-H1": 100 } }, undefined, undefined)), { "a@2026-H1": 50 });
});

test("a second rule into the same credits never writes over the first", () => {
  const first = planCarryover(rule, { old: { "2026": 500 } }, undefined, undefined)!;
  const usage: Record<string, Record<string, number>> = { old: { "2026": 500 }, older: { "2026-H1": 250 } };
  for (const u of first.usage) (usage[u.creditId] ??= {})[u.key] = u.amount;
  const second: CarryRule = { id: "older", cardId: "csr", from: "older", keys: "year", to: rule.to };
  const plan = planCarryover(second, usage, first.prefs, undefined);
  assert.deepEqual(plan?.usage, []);
});
