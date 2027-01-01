import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  historyEntry, markApplied, markRejected, overlapping, planApply, proposalText,
} from "./proposal-actions.ts";
import { validateProposal, type Proposal } from "./proposals.ts";
import type { Card } from "../data/types.ts";

const CARDS = [{
  id: "card-a",
  annualFee: 325,
  earnRates: [{ category: "other", multiplier: 1, cap: null }],
  credits: [{ id: "a-uber", name: "Uber Cash", amount: 10, period: "monthly", resetBasis: "calendar" }],
}] as unknown as Card[];

const today = new Date(2027, 1, 1, 9);
const make = (change: Partial<Proposal> = {}): Proposal => ({
  id: "a-fee",
  cardId: "card-a",
  target: { kind: "card", field: "annualFee" },
  oldValue: 325,
  newValue: 350,
  effectiveDate: "2027-02-01",
  sources: [{ outlet: "News", url: "https://example.com/a" }],
  label: "reported",
  status: "needs-review",
  createdAt: "2026-12-31",
  ...change,
});
const credit = (field: "amount" | "period" | "notes", oldValue: string | number | null, newValue: string | number) =>
  make({ target: { kind: "credit", creditId: "a-uber", field }, oldValue, newValue });
const plan = (p: unknown, options = {}) => planApply(p, CARDS, { today, ...options });

describe("planApply", () => {
  test("ready on the effective date, and after it", () => {
    assert.equal(plan(make()).kind, "ready");
    assert.equal(plan(make({ effectiveDate: "2026-12-01" })).kind, "ready");
  });

  test("refuses invalid, stale and closed proposals", () => {
    assert.equal(plan({ id: "x" }).kind, "refuse");
    assert.equal(plan(make(), { fileName: "other.json" }).kind, "refuse");
    const stale = plan(make({ oldValue: 300 }));
    assert.ok(stale.kind === "refuse" && /does not match the card/.test(stale.reasons.join()));
    const done = plan(markApplied(make(), today));
    assert.ok(done.kind === "refuse" && /already applied/.test(done.reasons.join()));
  });

  test("a test proposal only goes through in a dry run", () => {
    assert.equal(plan(make({ test: true })).kind, "refuse");
    assert.equal(plan(make({ test: true }), { dryRun: true }).kind, "ready");
  });

  test("waits for a future effective date, whatever else is open", () => {
    const p = make({ effectiveDate: "2027-02-02", unmodelled: "More to it" });
    assert.deepEqual(plan(p, { answered: true }), { kind: "wait", until: "2027-02-02" });
  });

  test("asks about other, unmodelled, an unknown date and a period rules cannot carry", () => {
    for (const p of [
      make({ target: { kind: "other" }, oldValue: null, newValue: "New credit", unmodelled: "New" }),
      make({ unmodelled: "More to it" }),
      make({ effectiveDate: null }),
      credit("period", "monthly", "quarterly"),
    ]) {
      assert.equal(plan(p).kind, "ask");
      assert.equal(plan(p, { answered: true }).kind, "ready");
    }
  });

  test("a credit's amount or period needs a new id, nothing else does", () => {
    const needs = (p: Proposal) => {
      const r = plan(p);
      return r.kind === "ready" && r.needsNewCreditId;
    };
    assert.equal(needs(credit("amount", 10, 15)), true);
    assert.equal(needs(credit("period", "monthly", "annual")), true);
    assert.equal(needs(credit("notes", null, "US only")), false);
    assert.equal(needs(make()), false);
  });

  test("names the other open proposals for the same field", () => {
    const others = [
      make(),
      make({ id: "b", newValue: 395 }),
      make({ id: "c", status: "applied", decidedAt: "2027-01-01" }),
      { ...credit("amount", 10, 15), id: "d" },
    ];
    const r = plan(make(), { others });
    assert.deepEqual(r.kind === "ready" && r.overlaps, ["b"]);
    assert.deepEqual(overlapping(make({ target: { kind: "other" } }), [make({ id: "e", target: { kind: "other" } })]), []);
  });
});

describe("historyEntry", () => {
  const rest = { date: "2027-02-01", effectiveDate: "2027-02-01", sources: make().sources };

  test("a card change goes under the card", () => {
    assert.deepEqual(historyEntry(make(), "Annual fee raised.", today), {
      list: "CARD_HISTORY",
      key: "card-a",
      entry: { change: "Annual fee raised.", from: 325, to: 350, ...rest },
    });
  });

  test("a credit change goes under the credit, or its new id", () => {
    const p = credit("amount", 10, 15);
    assert.equal(historyEntry(p, "Raised.", today).key, "a-uber");
    const moved = historyEntry(p, "Raised.", today, "a-uber-15");
    assert.deepEqual([moved.list, moved.key], ["BENEFIT_HISTORY", "a-uber-15"]);
  });

  test("an unknown effective date is left out, and dashes are refused", () => {
    assert.ok(!("effectiveDate" in historyEntry(make({ effectiveDate: null }), "Raised.", today).entry));
    assert.throws(() => historyEntry(make(), "Raised \u2014 a lot", today));
    assert.throws(() => historyEntry(make(), " ", today));
  });
});

describe("closing a proposal", () => {
  test("applied: dated, still valid once the card has changed, and only once", () => {
    const done = markApplied(make(), today);
    assert.equal(done.decidedAt, "2027-02-01");
    const changed = [{ ...CARDS[0], annualFee: 350 }];
    assert.equal(validateProposal(JSON.parse(proposalText(done)), changed, "a-fee.json").ok, true);
    assert.throws(() => markApplied(done, today));
  });

  test("rejected: dated with a reason, even when out of date", () => {
    const r = markRejected(make({ oldValue: 300 }), "Only a rumour", CARDS, today);
    assert.ok(r.ok);
    assert.deepEqual(
      [r.proposal.status, r.proposal.decidedAt, r.proposal.rejectedReason],
      ["rejected", "2027-02-01", "Only a rumour"],
    );
  });

  test("rejecting needs a one-line reason, an open proposal and a sound file", () => {
    assert.equal(markRejected(make(), "", CARDS, today).ok, false);
    assert.equal(markRejected(make(), "two\nlines", CARDS, today).ok, false);
    assert.equal(markRejected(markApplied(make(), today), "No", CARDS, today).ok, false);
    assert.equal(markRejected({ id: "x" }, "No", CARDS, today).ok, false);
    assert.equal(markRejected(null, "No", CARDS, today).ok, false);
  });
});
