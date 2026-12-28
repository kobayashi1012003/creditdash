/**
 * The range a card's "Opened on" date may take (QA-21, P2-04): not after
 * today on this device, and not before 1950. Shared by the field, the data
 * layer and the stored-data check, and matched by the database constraint
 * in supabase/migrations/20261219062832_opened_on_range.sql (which allows
 * one extra day because the server's date is UTC). No imports, so
 * `node --test` runs its tests directly.
 */

export const OPENED_EARLIEST = "1950-01-01";

/**
 * Why a local "YYYY-MM-DD" date cannot be an opened date, or null if it
 * can. `today` is the device's local date in the same format; the strings
 * compare correctly as text.
 */
export function openedDateProblem(date: string, today: string): "future" | "early" | null {
  if (date > today) return "future";
  if (date < OPENED_EARLIEST) return "early";
  return null;
}
