import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { endedBy, reviewCatalog, STALE_AFTER_DAYS } from "./catalog-review.ts";
import { CARDS } from "../data/cards.seed.ts";
import type { Card } from "../data/types.ts";

const card = (id: string, lastVerified: string, sourceUrl?: string, annualFee = 95) =>
  ({ id, name: id, lastVerified, sourceUrl, annualFee }) as Card;

describe("reviewCatalog", () => {
  const today = new Date(2026, 10, 1); // 1 November 2026

  test("counts days since the last check, stalest first", () => {
    const rows = reviewCatalog(
      [card("b", "2026-10-28"), card("a", "2026-07-01"), card("c", "2026-11-01")],
      today,
    );
    assert.deepEqual(rows.map((r) => [r.card.id, r.daysSince]), [
      ["a", 123],
      ["b", 4],
      ["c", 0],
    ]);
  });

  test(`flags a card at ${STALE_AFTER_DAYS} days, not before`, () => {
    const rows = reviewCatalog([card("due", "2026-08-03"), card("fine", "2026-08-04")], today);
    assert.equal(rows.find((r) => r.card.id === "due")?.stale, true);
    assert.equal(rows.find((r) => r.card.id === "fine")?.stale, false);
  });

  test("a card with a fee of $400 or more is due at 60 days", () => {
    const rows = reviewCatalog(
      [card("big", "2026-09-02", undefined, 895), card("small", "2026-09-02", undefined, 95)],
      today,
    );
    assert.equal(rows.find((r) => r.card.id === "big")?.stale, true);
    assert.equal(rows.find((r) => r.card.id === "small")?.stale, false);
  });

  test("a check dated in the future reads as today, not negative", () => {
    assert.equal(reviewCatalog([card("x", "2026-12-01")], today)[0].daysSince, 0);
  });

  test("reports the terms page when there is one", () => {
    const [row] = reviewCatalog([card("x", "2026-11-01", "https://example.test/terms")], today);
    assert.equal(row.source, "https://example.test/terms");
    assert.equal(reviewCatalog([card("y", "2026-11-01")], today)[0].source, null);
  });

  test("a limited credit counts as ended the day after its last day", () => {
    assert.equal(endedBy("2026-10-31", today), true);
    assert.equal(endedBy("2026-11-01", today), false);
  });

  const withLyft = {
    ...card("x", "2026-11-01"),
    credits: [
      { id: "a", name: "Lyft", amount: 10, period: "monthly", resetBasis: "calendar", endsOn: "2026-10-31" },
      { id: "b", name: "Peloton", amount: 10, period: "monthly", resetBasis: "calendar", endsOn: "2027-12-31" },
    ],
  } as Card;

  test("an ended credit every screen hides is kept quietly, not flagged", () => {
    const [row] = reviewCatalog([withLyft], today, "2026-11-01");
    assert.deepEqual([row.endedStillShown, row.endedKept, row.stale], [[], ["Lyft"], false]);
  });

  test("an ended credit is flagged while the card pages were built before it ended", () => {
    for (const builtOn of ["2026-10-20", "2026-10-31"]) {
      const [row] = reviewCatalog([withLyft], today, builtOn);
      assert.deepEqual([row.endedStillShown, row.endedKept, row.stale], [["Lyft"], [], true], builtOn);
    }
  });

  test("a credit still on its last day is neither", () => {
    const [row] = reviewCatalog([withLyft], new Date(2026, 9, 31, 23), "2026-10-20");
    assert.deepEqual([row.endedStillShown, row.endedKept], [[], []]);
  });

  test("with no build date, only the shared filter decides", () => {
    assert.deepEqual(reviewCatalog([withLyft], today)[0].endedKept, ["Lyft"]);
  });

  test("Sapphire Reserve's ended hotels credit is history, not a job", () => {
    const csr = CARDS.filter((c) => c.id === "csr");
    const [row] = reviewCatalog(csr, new Date(2027, 0, 2), "2027-01-01");
    assert.deepEqual([row.endedStillShown, row.endedKept], [[], ["Select hotel brands credit"]]);
  });
});

describe("the catalog itself", () => {
  test("every id is unique, and so is every credit and perk id", () => {
    const ids = CARDS.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
    const credits = CARDS.flatMap((c) => c.credits.map((x) => x.id));
    assert.equal(new Set(credits).size, credits.length);
    const perks = CARDS.flatMap((c) => (c.perks ?? []).map((x) => x.id));
    assert.equal(new Set(perks).size, perks.length);
  });

  test("every start and end date is a real ISO date", () => {
    for (const c of CARDS) {
      for (const x of c.credits) {
        if (x.endsOn) assert.match(x.endsOn, /^\d{4}-\d{2}-\d{2}$/, x.id);
        if (x.startsOn) assert.match(x.startsOn, /^\d{4}-\d{2}-\d{2}$/, x.id);
      }
    }
  });

  test("counted perks count something, and only free nights carry a points cap", () => {
    for (const c of CARDS) {
      for (const p of c.perks ?? []) {
        if (p.count) {
          assert.ok(Number.isInteger(p.count.perYear) && p.count.perYear > 0, p.id);
          assert.ok(p.count.unit[0] && p.count.unit[1], p.id);
        }
        if (p.pointsCap !== undefined) {
          assert.equal(p.kind, "free-night", p.id);
          assert.ok(p.count, `${p.id} has a cap but no count`);
        }
        // Free nights and companion fares are valued per one used, so they
        // need a count, or the calculator would list them as included.
        if (p.kind === "free-night" || p.kind === "companion") assert.ok(p.count, p.id);
      }
    }
  });

  test("Venture X's anniversary miles are a field, not fine print", () => {
    const vx = CARDS.find((c) => c.id === "venture-x")!;
    assert.deepEqual(vx.anniversaryBonus, { points: 10000, unit: "miles" });
    assert.ok(!(vx.finePrint ?? []).some((l) => /anniversary/i.test(l) && /10,000/.test(l)));
  });

  test("a boost is always above the rate it boosts", () => {
    for (const c of CARDS) {
      for (const r of c.earnRates) {
        if (r.boost) assert.ok(r.boost.multiplier > r.multiplier, `${c.id} ${r.category}`);
      }
    }
  });

  test("every card has an everything-else rate and a valid date", () => {
    for (const c of CARDS) {
      assert.ok(c.earnRates.some((r) => r.category === "other"), c.id);
      assert.match(c.lastVerified, /^\d{4}-\d{2}-\d{2}$/, c.id);
    }
  });

  test("cards checked against issuer terms say where", () => {
    for (const c of CARDS.filter((x) => x.lastVerified === "2026-11-01")) {
      assert.ok(c.sourceUrl?.startsWith("https://"), c.id);
    }
  });
});
