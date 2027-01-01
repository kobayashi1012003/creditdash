import type { Card, CardCredit } from "@/data/types";
import { offeredPeriods, onOffer } from "./credits/limited.ts";

/**
 * Which catalog cards are due for a fresh check against their issuer.
 *
 * Runtime imports are relative with their extension, so `node --test` runs
 * its tests directly. The admin page renders this; nothing else depends on it.
 */

/** A card unchecked for this long is flagged. Issuers change terms often. */
export const STALE_AFTER_DAYS = 90;

/**
 * Cards with a big fee are refreshed most often (Platinum, Sapphire
 * Reserve, Bilt), and a wrong credit on them costs the most, so they are
 * due sooner.
 */
export const HIGH_FEE = 400;
export const HIGH_FEE_STALE_AFTER_DAYS = 60;

/** Days after its last check that a card is due again. */
export function staleAfterDays(card: Pick<Card, "annualFee">): number {
  return card.annualFee >= HIGH_FEE ? HIGH_FEE_STALE_AFTER_DAYS : STALE_AFTER_DAYS;
}

export type ReviewRow = {
  card: Card;
  /** Whole days since `lastVerified`, never negative. */
  daysSince: number;
  stale: boolean;
  /** The issuer terms page it was checked against, if one is recorded. */
  source: string | null;
  /** Credits past their end date that a current screen may still show. */
  endedStillShown: string[];
  /** Credits past their end date and hidden, kept so past Tracker years can show them. */
  endedKept: string[];
  /**
   * Rotating-category quarters that need entering: this quarter's when it
   * is missing, and next quarter's from 30 days before it starts.
   */
  missingQuarters: string[];
};

/** Days before a quarter starts that its rotating categories are due. */
export const NEXT_QUARTER_DUE_DAYS = 30;

const quarterOf = (d: Date) => `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;

/** Quarter keys ("2026-Q4") a card's rotating rates still need, as of today. */
export function missingQuarters(card: Pick<Card, "rotatingRates">, today = new Date()): string[] {
  if (!card.rotatingRates?.length) return [];
  const now = quarterOf(today);
  const nextStart = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3 + 3, 1);
  const next = quarterOf(nextStart);
  const dueNext = nextStart.getTime() - today.getTime() <= NEXT_QUARTER_DUE_DAYS * DAY_MS;
  const out = new Set<string>();
  for (const rate of card.rotatingRates) {
    if (!rate.quarters[now]) out.add(now);
    if (dueNext && !rate.quarters[next]) out.add(next);
  }
  return [...out];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function daysBetween(fromIso: string, to: Date): number {
  const [y, m, d] = fromIso.split("-").map(Number);
  const from = Date.UTC(y, m - 1, d);
  const today = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.max(0, Math.round((today - from) / DAY_MS));
}

/** True once the whole of `endsOn` (an ISO date, its last day) is past. */
export function endedBy(endsOn: string, today = new Date()): boolean {
  const [y, m, d] = endsOn.split("-").map(Number);
  return today.getTime() >= new Date(y, m - 1, d + 1).getTime();
}

/**
 * Whether a credit past its end date can still be seen as active. Two ways:
 * the filter and sums that card pages, Compare and the current Tracker year
 * share still count it, or the site was last built on or before its last
 * day, so the card page sent to visitors was drawn while it was on offer
 * (card pages are built once, not per visit). Publishing again fixes that.
 *
 * `builtOn` is the build's own local date, the one those pages were drawn with.
 */
export function stillShown(credit: CardCredit, today: Date, builtOn?: string): boolean {
  if (onOffer(credit, today) || offeredPeriods(credit, undefined, today) > 0) return true;
  return Boolean(builtOn && credit.endsOn && builtOn <= credit.endsOn);
}

/** Every card, stalest first, then by name. */
export function reviewCatalog(cards: Card[], today = new Date(), builtOn?: string): ReviewRow[] {
  return cards
    .map((card) => {
      const daysSince = daysBetween(card.lastVerified, today);
      const ended = (card.credits ?? [])
        .filter((c) => c.endsOn && endedBy(c.endsOn, today))
        .map((c) => ({ name: c.name, shown: stillShown(c, today, builtOn) }));
      const endedStillShown = ended.filter((c) => c.shown).map((c) => c.name);
      const quarters = missingQuarters(card, today);
      return {
        card,
        daysSince,
        stale: daysSince >= staleAfterDays(card) || endedStillShown.length > 0 || quarters.length > 0,
        source: card.sourceUrl ?? null,
        endedStillShown,
        endedKept: ended.filter((c) => !c.shown).map((c) => c.name),
        missingQuarters: quarters,
      };
    })
    .sort((a, b) => b.daysSince - a.daysSince || a.card.name.localeCompare(b.card.name));
}
