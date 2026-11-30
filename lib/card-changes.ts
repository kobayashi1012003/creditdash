/**
 * What changed in our record of a card since its holder last opened it
 * (owner, 30 November 2026). A wallet card with unseen changes carries a
 * dot; opening its details lists them and marks them seen, in
 * `UserCard.prefs.changesSeen`, so it follows the account.
 *
 * Dependency-free so `node --test` runs it directly.
 */

export type DatedChange = { date: string; change: string };

export type CardChange = DatedChange & {
  /** The credit the change is about, absent for the card as a whole. */
  credit?: string;
};

/**
 * Changes dated on or before this are never news: this is the day the dots
 * began, and everything before it was already on screen.
 */
export const CARD_CHANGES_FROM = "2026-11-30";

/**
 * A card's changes after `seen` (an ISO date; absent means never opened
 * since the dots began), newest first. Credit names come from the card, so
 * a change to a credit the card no longer has is left out: its removal
 * belongs in the card's own history.
 */
export function unseenChanges(
  credits: { id: string; name: string }[],
  creditHistory: Record<string, DatedChange[]>,
  cardHistory: DatedChange[],
  seen: string | undefined,
): CardChange[] {
  const after = seen && seen > CARD_CHANGES_FROM ? seen : CARD_CHANGES_FROM;
  const out: CardChange[] = cardHistory.filter((c) => c.date > after).map((c) => ({ ...c }));
  for (const credit of credits) {
    for (const c of creditHistory[credit.id] ?? []) {
      if (c.date > after) out.push({ ...c, credit: credit.name });
    }
  }
  // Newest first; same day keeps card-level changes ahead of credit ones.
  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
