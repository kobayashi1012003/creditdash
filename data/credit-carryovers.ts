import type { CarryRule } from "@/lib/credits/carryover";

/**
 * Every catalog change that moved a credit to new ids, and how what users
 * recorded on the old one carries across (lib/credits/carryover.ts). Data,
 * no logic.
 *
 * **Add a rule whenever a credit gets a new id** (CLAUDE.md, "Card data"):
 * a split, a new period or amount, a rename of the id. Never remove one:
 * a browser or account that has not opened the app since still needs it.
 * Rule ids are stored in prefs, so never reuse or rename one.
 */
export const CARRY_RULES: CarryRule[] = [
  // The Edit: one $500 credit became two $250 stays (30 November 2026).
  {
    id: "csr-edit-split-2026-11",
    cardId: "csr",
    from: "csr-edit-500",
    to: [
      { id: "csr-edit-stay-1", cap: 250 },
      { id: "csr-edit-stay-2", cap: 250 },
    ],
  },
  {
    id: "csrb-edit-split-2026-11",
    cardId: "csr-business",
    from: "csrb-edit-500",
    to: [
      { id: "csrb-edit-stay-1", cap: 250 },
      { id: "csrb-edit-stay-2", cap: 250 },
    ],
  },
  // Earlier versions, retired before carry-overs existed (added 30
  // November 2026 so their records reappear). Later rules never write over
  // a period an earlier rule or the user already filled.
  {
    // The first Edit credit, $500 a calendar year (28 October 2026).
    id: "csr-edit-first-2026-10",
    cardId: "csr",
    from: "csr-edit",
    to: [
      { id: "csr-edit-stay-1", cap: 250 },
      { id: "csr-edit-stay-2", cap: 250 },
    ],
  },
  {
    // The Edit as two $250 halves of the year (2 November 2026, a
    // misreading): both halves of a year go to that year's stays.
    id: "csr-edit-halves-2026-11",
    cardId: "csr",
    from: "csr-edit-h",
    keys: "year",
    to: [
      { id: "csr-edit-stay-1", cap: 250 },
      { id: "csr-edit-stay-2", cap: 250 },
    ],
  },
  {
    // The same halves under their first id.
    id: "csr-stays-halves-2026-10",
    cardId: "csr",
    from: "csr-stays",
    keys: "year",
    to: [
      { id: "csr-edit-stay-1", cap: 250 },
      { id: "csr-edit-stay-2", cap: 250 },
    ],
  },
  {
    // Gold's Resy credit, first entered as $100 a half; it is $50.
    id: "gold-resy-50-2026-10",
    cardId: "amex-gold",
    from: "gold-resy",
    to: [{ id: "gold-resy-50", cap: 50 }],
  },
  {
    // United Explorer's TravelBank credit, first entered by card year; it
    // is a calendar year, paid once $10,000 is spent.
    id: "united-tb-calendar-2026-10",
    cardId: "united-explorer",
    from: "united-travel",
    keys: "year",
    to: [{ id: "united-tb-10k", cap: 100 }],
  },
];
