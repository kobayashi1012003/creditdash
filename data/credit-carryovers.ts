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
];
