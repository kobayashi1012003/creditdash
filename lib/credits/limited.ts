/**
 * Limited-time credits: a credit with `endsOn`, the last day it is offered,
 * as an ISO date ("2026-12-31").
 *
 * A credit that joined a card later has `startsOn`, its first day, and a
 * period counts only if it was still open then.
 *
 * A period counts only if it opens on or before the last day. Once it has
 * passed the credit is gone from every screen and every sum, rather than
 * shown as still available, which would be the confident wrong answer this
 * product exists to prevent. /admin flags it so it leaves the catalog too.
 *
 * Dependency-free like reset.ts, so `node --test` runs its tests directly.
 */
import { cycleInYear, PERIOD_COUNT, periodWindows, type CreditPeriod, type ResetBasis } from "./reset.ts";

export type LimitedCredit = {
  amount: number;
  period: CreditPeriod;
  resetBasis: ResetBasis;
  startsOn?: string;
  endsOn?: string;
};

export type AnniversaryOptions = { anniversaryMonth: number; anniversaryDay?: number };

/** Local midnight after the last day, or null for a credit with no end. */
function endsAt(credit: { endsOn?: string }): Date | null {
  if (!credit.endsOn) return null;
  const [y, m, d] = credit.endsOn.split("-").map(Number);
  return new Date(y, m - 1, d + 1);
}

/** True once the whole of the credit's last day has passed. */
export function creditEnded(credit: { endsOn?: string }, on = new Date()): boolean {
  const end = endsAt(credit);
  return end !== null && on >= end;
}

/** Local midnight on the first day, or null for a credit with no start. */
function startsAt(credit: { startsOn?: string }): Date | null {
  if (!credit.startsOn) return null;
  const [y, m, d] = credit.startsOn.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** False until the credit's first day. */
export function creditStarted(credit: { startsOn?: string }, on = new Date()): boolean {
  const start = startsAt(credit);
  return start === null || on >= start;
}

/** The one filter every current screen uses: started, and not ended. */
export function onOffer(credit: { startsOn?: string; endsOn?: string }, on = new Date()): boolean {
  return creditStarted(credit, on) && !creditEnded(credit, on);
}

/** Whether a period opens before the credit ends and closes after it starts. */
export function windowOffered(
  credit: { startsOn?: string; endsOn?: string },
  window: { start: Date; end: Date },
): boolean {
  const start = startsAt(credit);
  const end = endsAt(credit);
  return (end === null || window.start < end) && (start === null || window.end > start);
}

/**
 * Whether a past year of the Tracker lists this credit: it had not ended
 * when the year began, and it had started before that year's cycle closed.
 */
export function listedInYear(credit: LimitedCredit, anniversary: AnniversaryOptions, year: number): boolean {
  if (creditEnded(credit, new Date(year, 0, 1))) return false;
  if (!credit.startsOn) return true;
  const { period, resetBasis } = credit;
  const on = cycleInYear(year, { resetBasis, ...anniversary });
  return periodWindows({ period, resetBasis, ...anniversary, on }).some((w) => windowOffered(credit, w));
}

/**
 * How many periods of the current cycle the credit is offered for. Without
 * an anniversary (catalog views, Compare) the cycle is the calendar year,
 * which is the basis of every limited-time credit in the catalog.
 */
export function offeredPeriods(
  credit: LimitedCredit,
  anniversary?: AnniversaryOptions,
  on = new Date(),
): number {
  if (!credit.endsOn && !credit.startsOn) return PERIOD_COUNT[credit.period];
  if (creditEnded(credit, on)) return 0;
  return periodWindows({
    period: credit.period,
    resetBasis: anniversary ? credit.resetBasis : "calendar",
    anniversaryMonth: anniversary?.anniversaryMonth,
    anniversaryDay: anniversary?.anniversaryDay,
    on,
  }).filter((w) => windowOffered(credit, w)).length;
}
