import type { Card } from "./types";

/**
 * Cards people can add before their data is in (owner, 6 November 2026):
 * real art from the owner's folder, but no earn rates, credits or fee yet.
 * Empty since 29 November 2026, when the last 24 were researched and moved
 * into `CARDS`.
 *
 * They are kept out of `CARDS` on purpose. Everything that ranks, compares
 * or adds up money reads `CARDS`, so these can never produce a made-up
 * number; only the add sheet, `getCard` and the wallet see them, and each
 * shows "Details coming soon".
 *
 * To add one: a Card with `annualFee: 0`, `earnRates: []`, `credits: []`
 * and `pending: true`, named after its art in public/cards/. To finish one:
 * move it into `CARDS` in cards.seed.ts with its real data, check it against
 * the issuer, set `lastVerified`, and drop `pending`.
 */
export const PENDING_CARDS: Card[] = [];
