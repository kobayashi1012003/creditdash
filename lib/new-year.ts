/**
 * The New Year line in the app shell (components/shell/new-year-note.tsx):
 * which days it shows. Days are the device's own, as `YYYY-MM-DD`, from
 * `useToday`, so it goes at the visitor's midnight, even in an open tab,
 * with nothing to change in code. No imports, so `node --test` runs its
 * test directly.
 */

const FIRST_DAY = "2027-01-01";
const LAST_DAY = "2027-01-07";

/** False for "", which is what the server knows of today. */
export function isNewYearWeek(day: string): boolean {
  return day >= FIRST_DAY && day <= LAST_DAY;
}
