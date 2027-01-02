import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * Every screen that lists a card's credits goes through the shared filter,
 * so an ended credit cannot show as active. Compare skipped it until 1
 * January 2027, and nothing noticed. This reads the source, because the
 * mistake is in which list a screen draws, not in the filter.
 */
const SCREENS = [
  "components/compare/compare-view.tsx",
  "components/wallet/card-drawer.tsx",
  "components/tracker/tracker-view.tsx",
  "components/tracker/customize-drawer.tsx",
  "components/calculators/card-worth.tsx",
  "app/(marketing)/pricing/page.tsx",
  "components/features/calculator-demo.tsx",
];

/** A card's own list drawn directly: `c.credits.map(`, `[...card.credits]`. */
const UNFILTERED = /\b(?:c|card)\.credits\s*\.(?:map|filter|flatMap|forEach|reduce)\(|\.\.\.(?:c|card)\.credits\b/;

test("the pattern catches the Compare mistake", () => {
  assert.match("items={(c) => c.credits.map((credit) => ({", UNFILTERED);
  assert.doesNotMatch("liveCredits(c.credits).map((credit) => ({", UNFILTERED);
});

for (const file of SCREENS) {
  test(`${file} filters a card's credits`, () => {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    assert.match(source, /\b(?:liveCredits|creditsInYear)\(/);
    assert.doesNotMatch(source, UNFILTERED);
  });
}
