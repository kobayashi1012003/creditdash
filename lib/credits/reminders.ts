/**
 * Which credit reminders to send, and when. Used by the iPhone app
 * (docs/ios-app-plan.md), which only hands the result to iOS.
 *
 * A reminder is for money still unused, some days before its period closes.
 * Everything due on one day becomes one reminder, or the end of a month
 * would be a burst of them. Periods still to come are planned as unused; the
 * app plans again whenever something is ticked or it is opened.
 *
 * Depends only on its neighbours, so `node --test` runs its tests directly.
 */
import { money } from "../format.ts";
import { periodWindows, type CreditPeriod, type ResetBasis } from "./reset.ts";

/** Days before a period closes. Longer periods are worth more, so they get an early one too. */
export const LEAD_DAYS: Record<CreditPeriod, number[]> = {
  monthly: [3],
  quarterly: [7],
  semiannual: [30, 7],
  annual: [30, 7],
};

/** iOS keeps 64 waiting per app; a few are left free. */
export const MAX_REMINDERS = 60;

/** How far ahead to plan, for a phone where the app is not opened for a while. */
const MONTHS_AHEAD = 12;

export type ReminderCard = {
  id: string;
  name: string;
  anniversaryMonth: number;
  anniversaryDay?: number;
  credits: {
    id: string;
    name: string;
    amount: number;
    period: CreditPeriod;
    resetBasis: ResetBasis;
    endsOn?: string;
    /** Only paid after some spend, which the app cannot see, so never reminded. */
    spendToUnlock?: number;
  }[];
};

export type ReminderItem = {
  cardId: string;
  cardName: string;
  creditId: string;
  creditName: string;
  left: number;
  /** Days from the reminder to the reset: 1 is the next day. */
  days: number;
  /** The credit ends for good rather than starting again. */
  ends: boolean;
};

export type Reminder = { at: Date; items: ReminderItem[] };

export function planReminders({
  cards,
  usage,
  now,
  hour = 10,
  minute = 0,
  limit = MAX_REMINDERS,
}: {
  cards: ReminderCard[];
  /** Dollars used, by credit id then period key. */
  usage: Record<string, Record<string, number>>;
  now: Date;
  /** The time of day to send them, in the phone's own time zone. */
  hour?: number;
  minute?: number;
  limit?: number;
}): Reminder[] {
  const horizon = new Date(now.getFullYear(), now.getMonth() + MONTHS_AHEAD, now.getDate());
  const byTime = new Map<number, ReminderItem[]>();

  for (const card of cards) {
    for (const credit of card.credits) {
      if (credit.spendToUnlock) continue;
      const stops = dayAfter(credit.endsOn);
      for (const w of windowsUntil(horizon, now, card, credit)) {
        if (stops && w.start >= stops) break;
        const ends = stops !== null && stops <= w.end;
        const close = ends ? stops : w.end;
        const left = Math.round((credit.amount - (usage[credit.id]?.[w.key] ?? 0)) * 100) / 100;
        if (left <= 0) continue;
        for (const days of LEAD_DAYS[credit.period]) {
          const at = new Date(close.getFullYear(), close.getMonth(), close.getDate() - days, hour, minute);
          // A credit that ends early in its period can be due before it opens.
          if (at <= now || at > horizon || at < w.start) continue;
          const item = { cardId: card.id, cardName: card.name, creditId: credit.id, creditName: credit.name, left, days, ends };
          const due = byTime.get(at.getTime());
          if (due) due.push(item);
          else byTime.set(at.getTime(), [item]);
        }
      }
    }
  }

  return [...byTime]
    .sort(([a], [b]) => a - b)
    .slice(0, limit)
    .map(([time, items]) => ({ at: new Date(time), items: items.sort((a, b) => b.left - a.left) }));
}

/** The open period and every later one that starts before the horizon, in order. */
function windowsUntil(horizon: Date, now: Date, card: ReminderCard, credit: ReminderCard["credits"][number]) {
  const found = [];
  let on = now;
  while (on < horizon) {
    const cycle = periodWindows({
      period: credit.period,
      resetBasis: credit.resetBasis,
      anniversaryMonth: card.anniversaryMonth,
      anniversaryDay: card.anniversaryDay,
      on,
    });
    found.push(...cycle.filter((w) => w.end > now && w.start < horizon));
    on = cycle[cycle.length - 1].end;
  }
  return found;
}

/** Local midnight after an ISO last day, or null. */
function dayAfter(lastDay: string | undefined): Date | null {
  if (!lastDay) return null;
  const [y, m, d] = lastDay.split("-").map(Number);
  return new Date(y, m - 1, d + 1);
}

function inDays(days: number): string {
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

/** What a reminder says. The amount leads, since a lock screen may cut the rest. */
export function reminderText({ items }: Reminder): { title: string; body: string } {
  const [first] = items;
  if (items.length === 1) {
    return {
      title: `${money(first.left)} of ${first.creditName} left`,
      body: `${first.cardName}. It ${first.ends ? "ends for good" : "resets"} ${inDays(first.days)}.`,
    };
  }
  const total = Math.round(items.reduce((sum, i) => sum + i.left, 0) * 100) / 100;
  const when = items.every((i) => i.days === first.days) ? inDays(first.days) : "soon";
  const verb = items.every((i) => i.ends) ? "end for good" : items.some((i) => i.ends) ? "reset or end" : "reset";
  // Two cards can carry a credit of the same name.
  const names = [...new Set(items.map((i) => i.creditName))];
  const more = names.length - 2;
  const list = more > 0 ? `${names.slice(0, 2).join(", ")} and ${more} more` : names.join(" and ");
  return { title: `${money(total)} left on ${items.length} credits`, body: `They ${verb} ${when}: ${list}.` };
}
