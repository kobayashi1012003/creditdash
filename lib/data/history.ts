/**
 * Undo and redo for what the user changes (owner, 30 November 2026). Each
 * write in lib/data/index.ts records how to reverse itself and how to do
 * it again; undo runs the reverse through the same writes, so it saves to
 * the account like any change and can be refused like any change.
 *
 * In memory, per tab: a reload starts fresh. Changes to the same thing
 * within a moment of each other (sliding across a credit's boxes, typing a
 * balance) merge into one step. Nothing here runs while an undo or redo is
 * replaying, or while auto-fill ticks on the user's behalf.
 */

type Step = () => Promise<void>;

type Entry = {
  label: string;
  /** Same key within MERGE_MS merges into the step before. */
  key?: string;
  at: number;
  undo: Step[];
  redo: Step[];
};

export type HistoryEvent = {
  /** Increments every time, so the same message twice still shows. */
  id: number;
  kind: "done" | "undone" | "redone";
  label: string;
};

const LIMIT = 50;
const MERGE_MS = 1500;

let past: Entry[] = [];
let future: Entry[] = [];
let quiet = 0;
let event: HistoryEvent | null = null;
let eventId = 0;
let busy = false;

const listeners = new Set<() => void>();
function emit() {
  snapshot = null;
  for (const l of listeners) l();
}

/**
 * Records one change: `undo` puts things back, `redo` does it again. Call
 * only after the change has held.
 */
export function record(label: string, undo: Step, redo: Step, key?: string): void {
  if (quiet > 0) return;
  const now = Date.now();
  const top = past.at(-1);
  if (key && top && top.key === key && now - top.at < MERGE_MS) {
    // Reversed in the opposite order to how it was done.
    top.undo.unshift(undo);
    top.redo.push(redo);
    top.at = now;
    top.label = label;
  } else {
    past.push({ label, key, at: now, undo: [undo], redo: [redo] });
    if (past.length > LIMIT) past.shift();
  }
  future = [];
  event = { id: ++eventId, kind: "done", label };
  emit();
}

/** Runs `fn` without recording anything it changes. */
export async function quietly<T>(fn: () => Promise<T>): Promise<T> {
  quiet++;
  try {
    return await fn();
  } finally {
    quiet--;
  }
}

async function replay(from: Entry[], to: Entry[], steps: (e: Entry) => Step[], kind: HistoryEvent["kind"]) {
  if (busy) return;
  const entry = from.pop();
  if (!entry) return;
  busy = true;
  emit();
  try {
    await quietly(async () => {
      for (const step of steps(entry)) await step();
    });
  } finally {
    busy = false;
  }
  entry.at = 0; // never merge into a replayed step
  to.push(entry);
  event = { id: ++eventId, kind, label: entry.label };
  emit();
}

export function undo(): Promise<void> {
  return replay(past, future, (e) => e.undo, "undone");
}

export function redo(): Promise<void> {
  return replay(future, past, (e) => e.redo, "redone");
}

/** Forgets everything: a different account or an emptied wallet. */
export function clearHistory(): void {
  past = [];
  future = [];
  event = null;
  emit();
}

export type HistoryState = {
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  busy: boolean;
  event: HistoryEvent | null;
};

let snapshot: HistoryState | null = null;
const SERVER: HistoryState = {
  canUndo: false,
  canRedo: false,
  undoLabel: null,
  redoLabel: null,
  busy: false,
  event: null,
};

export function historySnapshot(): HistoryState {
  snapshot ??= {
    canUndo: past.length > 0 && !busy,
    canRedo: future.length > 0 && !busy,
    undoLabel: past.at(-1)?.label ?? null,
    redoLabel: future.at(-1)?.label ?? null,
    busy,
    event,
  };
  return snapshot;
}

export function serverHistorySnapshot(): HistoryState {
  return SERVER;
}

export function subscribeHistory(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}
