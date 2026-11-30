/**
 * Carrying a user's records across a change to the catalog (owner, 30
 * November 2026): when a credit is split, renamed or re-periodised under a
 * new id, what was recorded on the old one moves to the new ones, so a
 * catalog change never loses or rewrites anyone's history.
 *
 * The rules:
 * - **Additive only.** Nothing recorded under the old id is edited or
 *   deleted; the carried copy is written under the new ids beside it.
 * - **Never over the user.** A new id that already has a value for a
 *   period keeps it, and a note already on the new credit stays.
 * - **Once.** The card's prefs record the rule's id in `carried`, so a
 *   period the user later clears on a new credit is not filled again. The
 *   note has its own mark, `<rule id>:note`, because notes are Premium to
 *   write: a Free user's note waits, untouched, until it can be copied.
 *
 * Dependency-free so `node --test` runs it directly. The rules themselves
 * live in data/credit-carryovers.ts; lib/data applies the plan.
 */

export type CarryRule = {
  /** Stable: recorded in prefs once applied. */
  id: string;
  /** The card whose credit changed. */
  cardId: string;
  /** The old credit id, which the catalog no longer has. */
  from: string;
  /**
   * The new credits, filled in order up to each one's cap per period: a
   * $500 record split over two $250 credits fills the first, then the
   * second.
   */
  to: { id: string; cap: number }[];
  /**
   * When the new credits run on a different period from the old one:
   * "year" files every old period under the calendar year it falls in
   * (a half, quarter or month into its year; an anniversary year into the
   * calendar year it mostly covers), adding them up. Absent: the keys are
   * the same on both sides.
   */
  keys?: "year";
};

/**
 * The calendar year an old period key belongs to: "2026-H1", "2026-Q3"
 * and "2026-03" are 2026; an anniversary cycle "a2025-11" runs November
 * 2025 to October 2026, so it is 2026, the year it mostly covers (a cycle
 * starting in July or later counts as the next year). Null for anything
 * else, which is then left where it is.
 */
export function yearOfKey(key: string): string | null {
  const plain = /^(\d{4})(?:$|-)/.exec(key);
  if (plain) return plain[1];
  const cycle = /^a(\d{4})-(\d{2})(?:$|:)/.exec(key);
  if (cycle) {
    const year = Number(cycle[1]);
    return String(Number(cycle[2]) >= 7 ? year + 1 : year);
  }
  return null;
}

type Usage = Record<string, Record<string, number>>;

/** The parts of a card's Tracker prefs a carry-over reads and writes. */
export type CarryPrefs = {
  order?: string[];
  hidden?: string[];
  colors?: Record<string, string>;
  autofill?: Record<string, unknown>;
  assumed?: Record<string, string[]>;
  carried?: string[];
};

export type CarryPlan = {
  /** New usage to write: credit id, period key, amount. */
  usage: { creditId: string; key: string; amount: number }[];
  /** The card's prefs after the carry-over, marks included. */
  prefs: CarryPrefs;
  /** The old credit's note, to copy to the first new credit, if any. */
  note: { to: string; text: string } | null;
};

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * What applying `rule` to one card would write, or null when there is
 * nothing (more) to carry. `canNote` says whether notes can be written
 * now. Pure: reads its arguments, changes none of them.
 */
export function planCarryover(
  rule: CarryRule,
  usage: Usage,
  prefs: CarryPrefs | undefined,
  notes: Record<string, string> | undefined,
  canNote = true,
): CarryPlan | null {
  const p = prefs ?? {};
  const noteMark = `${rule.id}:note`;
  const recordsDone = p.carried?.includes(rule.id) ?? false;
  const noteDone = p.carried?.includes(noteMark) ?? false;
  const ids = rule.to.map((t) => t.id);
  const noteText = notes?.[rule.from]?.trim() ? notes[rule.from] : null;
  const noteFree = !notes?.[ids[0]]?.trim();

  const out: CarryPlan["usage"] = [];
  const next: CarryPrefs = { ...p, carried: [...(p.carried ?? [])] };
  let changed = false;

  if (!recordsDone) {
    const filled = new Map<string, Set<string>>(); // new key -> new ids that got some
    // The old records under the new credits' keys, added up per key.
    const byKey = new Map<string, number>();
    for (const [oldKey, amount] of Object.entries(usage[rule.from] ?? {})) {
      if (!(amount > 0)) continue;
      const key = rule.keys === "year" ? yearOfKey(oldKey) : oldKey;
      if (key === null) continue;
      byKey.set(key, round((byKey.get(key) ?? 0) + amount));
    }
    for (const [key, amount] of byKey) {
      // The user already recorded this period on the new credits: leave it.
      if (rule.to.some((t) => (usage[t.id]?.[key] ?? 0) > 0)) continue;
      let left = amount;
      for (const t of rule.to) {
        if (left <= 0) break;
        const put = round(Math.min(left, t.cap));
        out.push({ creditId: t.id, key, amount: put });
        left = round(left - put);
        filled.set(key, (filled.get(key) ?? new Set()).add(t.id));
      }
    }

    const refs =
      p.order?.includes(rule.from) ||
      p.hidden?.includes(rule.from) ||
      p.colors?.[rule.from] !== undefined ||
      p.autofill?.[rule.from] !== undefined ||
      p.assumed?.[rule.from] !== undefined;

    // Any old record at all marks the rule done, even when every period was
    // already filled, so a period cleared later is never refilled from it.
    if (byKey.size > 0 || refs || noteText) {
      changed = true;
      next.carried!.push(rule.id);
      // Every old setting is kept as it was; the new ids get the same.
      if (p.order?.includes(rule.from)) {
        // The new credits take the old one's place; the old id stays in
        // the list, unseen, as recorded.
        const rest = p.order.filter((id) => !ids.includes(id));
        const pos = rest.indexOf(rule.from) + 1;
        next.order = [...rest.slice(0, pos), ...ids, ...rest.slice(pos)];
      }
      if (p.hidden?.includes(rule.from)) next.hidden = [...new Set([...p.hidden, ...ids])];
      const colour = p.colors?.[rule.from];
      if (colour !== undefined) {
        next.colors = { ...p.colors };
        for (const id of ids) next.colors[id] ??= colour;
      }
      const auto = p.autofill?.[rule.from];
      if (auto !== undefined) {
        next.autofill = { ...p.autofill };
        for (const id of ids) next.autofill[id] ??= auto;
      }
      const assumedKeys = p.assumed?.[rule.from]
        ?.map((k) => (rule.keys === "year" ? yearOfKey(k) : k))
        .filter((k): k is string => k !== null);
      if (assumedKeys) {
        next.assumed = { ...p.assumed };
        for (const id of ids) {
          const keys = assumedKeys.filter((k) => filled.get(k)?.has(id));
          if (keys.length > 0) next.assumed[id] = [...new Set([...(next.assumed[id] ?? []), ...keys])];
        }
      }
    }
  }

  // The note: copied once it can be written, unless the new credit already
  // has one. With no note at all, there is nothing to wait for.
  let note: CarryPlan["note"] = null;
  if (!noteDone) {
    if (!noteText || !noteFree) {
      if (changed) next.carried!.push(noteMark);
    } else if (canNote) {
      note = { to: ids[0], text: noteText };
      next.carried!.push(noteMark);
      changed = true;
    }
  }

  return changed ? { usage: out, prefs: next, note } : null;
}
