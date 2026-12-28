/**
 * Decisions about keeping a signed-in tab in step with the account, kept
 * apart from store.ts so they can be tested without a browser. No imports
 * and no path aliases, so `node --test` runs the tests directly.
 *
 * A signed-in tab used to read the account once and never again, so a tab
 * left open showed, and acted on, old data (QA-20, QA-23, P2-01). The store
 * now reads it again when the tab comes back to the front, under the rules
 * below.
 */

/** A tab that loaded this recently is fresh enough not to read again. */
export const REFRESH_AFTER_MS = 30_000;

export type RefreshCheck = {
  /** Signed in, and the account (not only this browser's copy) loaded. */
  connected: boolean;
  /** A refresh is already reading. */
  running: boolean;
  /** Saves sent and not yet answered. */
  saving: number;
  /** When the account was last read successfully, in ms. 0 for never. */
  lastLoad: number;
  now: number;
  /** Another tab saved since this one last read, so skip the time rule. */
  stale: boolean;
};

/** Whether to read the account again now. */
export function shouldRefresh(c: RefreshCheck): boolean {
  if (!c.connected || c.running || c.saving > 0) return false;
  if (c.stale) return true;
  return c.now - c.lastLoad >= REFRESH_AFTER_MS;
}

/**
 * Whether a finished read may replace what is on screen. Not if a change
 * started while it was reading (the read may not include it), and not while
 * a save is still out (the database may not hold it yet).
 */
export function refreshStillValid(changesAtStart: number, changesNow: number, saving: number): boolean {
  return changesAtStart === changesNow && saving === 0;
}

/**
 * Runs tasks one after another, in the order they were queued (P2-02). Saves
 * to the account go through one of these, so a quick tick then untick, or an
 * amount typed digit by digit, reaches the database in the order it was
 * made and the last change is the one that stays. A task that fails does not
 * stop the ones behind it; its own caller still sees the failure.
 */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = tail.then(task);
    tail = next.catch(() => {});
    return next;
  };
}

/**
 * Writes a value, and when the write is refused as stale (another tab or
 * device saved first), asks for a fresh value built on what is stored now
 * and tries again, at most `retries` more times (QA-20, P2-01). Returns the
 * value that was written. Any other failure, or still stale after the last
 * retry, is thrown to the caller.
 */
export async function writeUnlessStale<T>(
  first: T,
  write: (value: T) => Promise<void>,
  isStale: (error: unknown) => boolean,
  rebuild: () => Promise<T>,
  retries = 3,
): Promise<T> {
  let value = first;
  for (let attempt = 0; ; attempt++) {
    try {
      await write(value);
      return value;
    } catch (e) {
      if (!isStale(e) || attempt >= retries) throw e;
      value = await rebuild();
    }
  }
}

/** What an undo could not put back with the card itself. */
export type RestoreGaps = { history: boolean; notes: string[] };

/**
 * Puts a removed card back in its three parts (P2-05). Only the card itself
 * is all or nothing: if it is refused, that is thrown and nothing came back.
 * Once it is in, a part that fails is reported instead, because the card is
 * in the database and hiding it again would only have it return, empty, on
 * the next visit.
 */
export async function restoreInParts(parts: {
  card: () => Promise<void>;
  history: () => Promise<void>;
  /** One per note, named so the caller knows which failed. */
  notes: { id: string; save: () => Promise<void> }[];
}): Promise<RestoreGaps> {
  await parts.card();
  const gaps: RestoreGaps = { history: false, notes: [] };
  try {
    await parts.history();
  } catch {
    gaps.history = true;
  }
  for (const note of parts.notes) {
    try {
      await note.save();
    } catch {
      gaps.notes.push(note.id);
    }
  }
  return gaps;
}

/** What to tell the user about an undo with gaps, or null when it all came back. */
export function restoreMessage(gaps: RestoreGaps[]): string | null {
  const history = gaps.some((g) => g.history);
  const notes = gaps.some((g) => g.notes.length > 0);
  if (!history && !notes) return null;
  const what = history && notes ? "credit history and notes" : history ? "credit history" : "notes";
  const back = gaps.length === 1 ? "The card is" : "The cards are";
  return `${back} back, but some ${what} could not be restored. Check your connection, then choose Redo and Undo to try again.`;
}
