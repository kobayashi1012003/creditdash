import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_OUTLET, MAX_SOURCES, MAX_TEXT, MAX_URL,
  proposalTiming, validateProposal,
} from "./proposals.ts";
import type { Card } from "../data/types.ts";

const CARD = {
  id: "card-a",
  annualFee: 325,
  foreignTransactionFee: null,
  loungeAccess: null,
  earnRates: [{ category: "dining", multiplier: 4, cap: 50000 }, { category: "other", multiplier: 1, cap: null }],
  credits: [{ id: "a-uber", name: "Uber Cash", amount: 10, period: "monthly", resetBasis: "calendar" }],
} as unknown as Card;

const base = () => ({
  id: "a-fee",
  cardId: "card-a",
  target: { kind: "card", field: "annualFee" } as Record<string, unknown>,
  oldValue: 325 as unknown,
  newValue: 350 as unknown,
  effectiveDate: "2027-02-01" as unknown,
  sources: [{ outlet: "Business Wire", url: "https://example.com/a" }] as unknown,
  label: "issuer-confirmed",
  status: "pending",
  createdAt: "2026-12-31",
});

const errorsOf = (change: Record<string, unknown>, file?: string) => {
  const r = validateProposal({ ...base(), ...change }, [CARD], file);
  return r.ok ? [] : r.errors;
};
const passes = (change: Record<string, unknown> = {}, file?: string) =>
  assert.deepEqual(errorsOf(change, file), []);
const fails = (change: Record<string, unknown>, message: RegExp, file?: string) =>
  assert.match(errorsOf(change, file).join("\n"), message);

describe("validateProposal", () => {
  test("accepts a sound proposal for each kind of target", () => {
    passes({}, "a-fee.json");
    passes({ target: { kind: "card", field: "firstYearFee" }, oldValue: null, newValue: 0 });
    passes({ target: { kind: "earnRate", category: "dining", field: "multiplier" }, oldValue: 4, newValue: 3 });
    passes({ target: { kind: "earnRate", category: "other", field: "cap" }, oldValue: null, newValue: 5000 });
    passes({ target: { kind: "credit", creditId: "a-uber", field: "amount" }, oldValue: 10, newValue: 12.95 });
    passes({ target: { kind: "credit", creditId: "a-uber", field: "period" }, oldValue: "monthly", newValue: "quarterly" });
    passes({ target: { kind: "credit", creditId: "a-uber", field: "endsOn" }, oldValue: null, newValue: "2027-06-30" });
  });

  test("refuses anything that is not an object", () => {
    for (const bad of [null, undefined, "x", 1, []]) {
      assert.equal(validateProposal(bad, [CARD]).ok, false);
    }
  });

  test("refuses every missing required field", () => {
    for (const key of Object.keys(base())) {
      const p: Record<string, unknown> = base();
      delete p[key];
      assert.equal(validateProposal(p, [CARD]).ok, false, key);
    }
  });

  test("refuses fields it does not know", () => {
    fails({ html: "<b>" }, /not allowed/);
    fails({ target: { kind: "card", field: "annualFee", x: 1 } }, /target has a field/);
    fails({ sources: [{ outlet: "A", url: "https://a.test", x: 1 }] }, /nothing else/);
  });

  test("id is a plain slug and matches the file", () => {
    fails({ id: "../a" }, /^id must be/);
    fails({ id: "a".repeat(81) }, /^id must be/);
    fails({}, /match the file name/, "other.json");
  });

  test("the card and the target must exist", () => {
    fails({ cardId: "nope" }, /not a card/);
    fails({ target: { kind: "card", field: "constructor" } }, /target\.field/);
    fails({ target: { kind: "nope" } }, /target\.kind/);
    fails({ target: { kind: "earnRate", category: "gas", field: "multiplier" }, oldValue: 1, newValue: 2 }, /not on this card/);
    fails({ target: { kind: "credit", creditId: "nope", field: "amount" }, oldValue: 1, newValue: 2 }, /not on this card/);
  });

  test("values must suit the field", () => {
    for (const bad of ["350", -1, NaN, Infinity, null, true]) fails({ newValue: bad }, /newValue/);
    const period = { kind: "credit", creditId: "a-uber", field: "period" };
    fails({ target: period, oldValue: "monthly", newValue: "toString" }, /newValue/);
    fails({ target: { ...period, field: "endsOn" }, oldValue: null, newValue: "soon" }, /newValue/);
    fails({ target: { ...period, field: "notes" }, oldValue: null, newValue: "x".repeat(MAX_TEXT + 1) }, /newValue/);
    fails({ newValue: 325 }, /are the same/);
  });

  test("the old value must match the card while the proposal is open", () => {
    fails({ oldValue: 300 }, /does not match the card/);
    fails({ oldValue: 300, status: "needs-review" }, /does not match the card/);
    passes({ oldValue: 300, status: "applied", decidedAt: "2027-02-01" });
    passes({ oldValue: 300, status: "rejected", decidedAt: "2027-02-01", rejectedReason: "Not so" });
  });

  test("dates must be real", () => {
    passes({ effectiveDate: null });
    for (const bad of ["2027-02-30", "2027-2-1", "tomorrow", 20270201]) fails({ effectiveDate: bad }, /effectiveDate/);
    fails({ createdAt: "2026-13-01" }, /createdAt/);
  });

  test("sources are https only, within limits", () => {
    const src = (url: unknown, outlet: unknown = "News") => ({ sources: [{ outlet, url }] });
    for (const bad of [
      "http://example.com", "javascript:alert(1)", "data:text/html,x", "example.com",
      "https://news.test@evil.test/", " https://example.com", `https://example.com/${"a".repeat(MAX_URL)}`, 5,
    ]) fails(src(bad), /url must be/);
    fails(src("https://example.com", "x".repeat(MAX_OUTLET + 1)), /outlet must be/);
    fails(src("https://example.com", "News\u202Eevil"), /outlet must be/);
    fails({ sources: [] }, /sources must list/);
    const one = { outlet: "News", url: "https://example.com" };
    passes({ sources: Array(MAX_SOURCES).fill(one) });
    fails({ sources: Array(MAX_SOURCES + 1).fill(one) }, /sources must list/);
  });

  test("label and status are from the list", () => {
    fails({ label: "confirmed" }, /label/);
    fails({ status: "approved" }, /status/);
  });

  test("reported and unmodelled changes always need review", () => {
    fails({ label: "reported" }, /must be needs-review/);
    passes({ label: "reported", status: "needs-review" });
    fails({ unmodelled: "Shares a cap with groceries" }, /must be needs-review/);
    passes({ unmodelled: "Shares a cap with groceries", status: "needs-review" });
  });

  test("a change with no field to point at must explain itself", () => {
    const other = { target: { kind: "other" }, oldValue: null, newValue: "New $50 credit", status: "needs-review" };
    fails(other, /needs an unmodelled note/);
    passes({ ...other, unmodelled: "A credit we do not list yet" });
  });

  test("a closed proposal says when, and a rejected one says why", () => {
    const decidedAt = "2027-02-01";
    fails({ status: "applied" }, /decidedAt/);
    fails({ decidedAt }, /decidedAt/);
    fails({ status: "rejected", decidedAt }, /rejectedReason/);
    fails({ status: "rejected", decidedAt, rejectedReason: "two\nlines" }, /rejectedReason/);
    fails({ status: "applied", decidedAt, rejectedReason: "x" }, /rejectedReason/);
  });

  test("unmodelled and test are checked", () => {
    fails({ unmodelled: "x".repeat(MAX_TEXT + 1), status: "needs-review" }, /unmodelled must be/);
    fails({ test: false }, /test can only/);
    passes({ test: true });
  });

  test("messages never repeat what the file said", () => {
    const secret = "REPEATED";
    const bad = Object.fromEntries(Object.keys(base()).map((k) => [k, secret]));
    const r = validateProposal({ ...bad, [secret]: 1 }, [CARD]);
    assert.ok(!r.ok && r.errors.every((e) => !e.includes(secret)));
  });
});

describe("proposalTiming", () => {
  const p = { status: "needs-review", effectiveDate: "2027-02-01" } as const;
  test("upcoming before the day, due from local midnight", () => {
    assert.equal(proposalTiming(p, new Date(2027, 0, 31, 23, 59)), "upcoming");
    assert.equal(proposalTiming(p, new Date(2027, 1, 1)), "due");
  });
  test("nothing for a closed proposal or an unknown date", () => {
    assert.equal(proposalTiming({ ...p, status: "applied" }), null);
    assert.equal(proposalTiming({ ...p, effectiveDate: null }), null);
  });
});
