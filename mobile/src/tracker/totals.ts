/**
 * What the Tracker's figures mean. Pure, and tested with `node --test`.
 *
 * "Left" is what can still be used: the open period and the ones to come.
 * A period that has closed is gone, so its unused money is not counted.
 */
import type { PeriodWindow } from "../../../lib/credits/reset";

/** The parts of lib/credits.ts's CreditState these sums need. */
export type Slots = {
  windows: Pick<PeriodWindow, "start" | "end">[];
  /** Dollars used in each window. */
  used: number[];
  /** False where a limited-time credit ends before the window opens. */
  offered: boolean[];
};

export type ToUse = {
  left: number;
  /** The period running now, or null when there is none to use. */
  open: { index: number; left: number; days: number } | null;
};

const cents = (n: number) => Math.round(n * 100) / 100;
const dayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Whole local days from now to a date: 1 is tomorrow. Clock changes do not shift it. */
export function daysUntil(end: Date, now: Date): number {
  return Math.round((dayOf(end).getTime() - dayOf(now).getTime()) / 86_400_000);
}

export function toUse(slots: Slots, amount: number, now: Date, endsOn?: string): ToUse {
  let left = 0;
  let open: ToUse["open"] = null;
  // A limited-time credit's last day is its own; it stops the day after.
  const [y, m, d] = (endsOn ?? "").split("-").map(Number);
  const stops = endsOn ? new Date(y, m - 1, d + 1) : null;
  slots.windows.forEach((w, index) => {
    const end = stops && stops < w.end ? stops : w.end;
    if (!slots.offered[index] || end <= now) return;
    const unused = cents(Math.max(0, amount - (slots.used[index] ?? 0)));
    left += unused;
    if (w.start <= now) open = { index, left: unused, days: daysUntil(end, now) };
  });
  return { left: cents(left), open };
}

export type NextReset = { left: number; days: number; names: string[] };

/** Everything that resets on the nearest day with money still unused. */
export function nextReset(credits: { name: string; use: ToUse }[]): NextReset | null {
  const waiting = credits.flatMap(({ name, use }) => (use.open && use.open.left > 0 ? [{ name, ...use.open }] : []));
  if (waiting.length === 0) return null;
  const days = Math.min(...waiting.map((w) => w.days));
  const soonest = waiting.filter((w) => w.days === days);
  return { days, left: cents(soonest.reduce((s, w) => s + w.left, 0)), names: soonest.map((w) => w.name) };
}

/** "today", "tomorrow", "in 5 days". */
export function inDays(days: number): string {
  if (days <= 0) return "today";
  return days === 1 ? "tomorrow" : `in ${days} days`;
}
