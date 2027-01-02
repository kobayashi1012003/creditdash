/**
 * What the marketing demos show for a given day (QA-04). They used to be
 * fixed to a day in October or November and went stale; now each follows
 * the visitor's own date, so the marked month is always this one. The
 * sample spending keeps its shape and moves with it, and simply gets
 * shorter near January. No imports, so `node --test` runs its tests.
 */

/** A `YYYY-MM-DD` day as the demos use it. */
export function demoDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return {
    date: new Date(year, month - 1, date),
    /** 0 for January. */
    month: month - 1,
    /** 0 for January to June, 1 for July to December. */
    half: month > 6 ? 1 : 0,
    /** Days left in the month, today included, as the Tracker counts them. */
    daysLeft: new Date(year, month, 0).getDate() - date + 1,
  };
}

/**
 * The home page's three monthly credits: months already ticked per row,
 * and the slots the pointer then visits, up to this month.
 */
export function creditDemoPlan(now: number): { through: number[]; steps: [number, number][] } {
  const through = [now - 3, now - 4, now - 2].map((n) => Math.max(0, n));
  const steps: [number, number][] = [];
  for (let month = Math.min(...through); month <= now; month++) {
    for (const row of [0, 2, 1]) if (month >= through[row]) steps.push([row, month]);
  }
  return { through, steps };
}

/** The hero's Amex Gold: slots already used per credit, before this month's are ticked. */
export function heroUsed(period: string, index: number, month: number, half: number): number {
  if (period === "monthly") return index === 3 ? Math.max(0, month - 3) : month;
  return period === "semiannual" ? half : 1;
}
