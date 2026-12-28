import { test } from "node:test";
import assert from "node:assert/strict";
import type { Persisted } from "../../../lib/data/schema";
import { addCards, removeCards, setOrder } from "./changes.ts";

const now = new Date(2026, 11, 31, 23, 30);

function state(over: Partial<Persisted> = {}): Persisted {
  return {
    version: 3,
    profile: { plan: "premium" },
    userCards: [],
    creditUsage: {},
    pointBalances: [],
    valuations: [],
    notes: { general: "", credits: {} },
    ...over,
  };
}

const ids = (s: Persisted) => s.userCards.map((c) => c.cardId);

test("cards are added in order, dated today in local time", () => {
  const s = addCards(state(), ["amex-gold", "csr"], now);
  assert.deepEqual(ids(s), ["amex-gold", "csr"]);
  assert.deepEqual(s.userCards.map((c) => c.sortOrder), [0, 1]);
  assert.equal(s.userCards[0].openedOn, "2026-12-31");
  assert.equal(s.userCards[0].anniversaryMonth, 12);
});

test("a card already held, repeated or unknown adds nothing", () => {
  const s = addCards(state(), ["csr"], now);
  assert.equal(addCards(s, ["csr", "no-such-card"], now), s);
  assert.deepEqual(ids(addCards(state(), ["csr", "csr"], now)), ["csr"]);
});

test("the free plan's limit holds", () => {
  const s = addCards(state({ profile: { plan: "free" } }), ["amex-gold", "csr"], now);
  assert.deepEqual(ids(s), ["amex-gold"]);
});

test("removing a card takes its own history and notes, and closes the gap", () => {
  const full = {
    ...addCards(state(), ["amex-gold", "csr", "amex-platinum"], now),
    creditUsage: { "gold-dining": { "2026-12": 10 }, "someone-else": { "2026": 5 } },
    notes: { general: "keep", credits: { "amex-gold": { "gold-dining": "x" }, csr: { a: "y" } } },
  };
  const s = removeCards(full, ["amex-gold"]);
  assert.deepEqual(ids(s), ["csr", "amex-platinum"]);
  assert.deepEqual(s.userCards.map((c) => c.sortOrder), [0, 1]);
  assert.deepEqual(s.creditUsage, { "someone-else": { "2026": 5 } });
  assert.deepEqual(s.notes, { general: "keep", credits: { csr: { a: "y" } } });
  assert.equal(removeCards(s, ["amex-gold"]), s);
});

test("a new order is kept, contiguous, and an unnamed card goes last", () => {
  const s = addCards(state(), ["amex-gold", "csr", "amex-platinum"], now);
  const moved = setOrder(s, ["amex-platinum", "amex-gold"]);
  assert.deepEqual(ids(moved), ["amex-platinum", "amex-gold", "csr"]);
  assert.deepEqual(moved.userCards.map((c) => c.sortOrder), [0, 1, 2]);
  assert.equal(setOrder(s, ["amex-gold", "csr", "amex-platinum"]), s);
});
