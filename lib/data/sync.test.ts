import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createQueue,
  REFRESH_AFTER_MS,
  refreshStillValid,
  restoreInParts,
  restoreMessage,
  shouldRefresh,
  writeUnlessStale,
  type RefreshCheck,
} from "./sync.ts";

const base: RefreshCheck = {
  connected: true,
  running: false,
  saving: 0,
  lastLoad: 0,
  now: REFRESH_AFTER_MS * 10,
  stale: false,
};

test("refreshes a connected tab that loaded long ago", () => {
  assert.equal(shouldRefresh(base), true);
});

test("does not refresh the demo, the saved copy, or a tab already refreshing", () => {
  assert.equal(shouldRefresh({ ...base, connected: false }), false);
  assert.equal(shouldRefresh({ ...base, running: true }), false);
});

test("never refreshes while a save is out", () => {
  assert.equal(shouldRefresh({ ...base, saving: 1 }), false);
  assert.equal(shouldRefresh({ ...base, saving: 1, stale: true }), false);
});

test("a recent load is fresh enough, unless another tab saved since", () => {
  const recent = { ...base, lastLoad: base.now - REFRESH_AFTER_MS + 1 };
  assert.equal(shouldRefresh(recent), false);
  assert.equal(shouldRefresh({ ...recent, stale: true }), true);
  assert.equal(shouldRefresh({ ...base, lastLoad: base.now - REFRESH_AFTER_MS }), true);
});

test("a read is thrown away if a change started during it or a save is out", () => {
  assert.equal(refreshStillValid(3, 3, 0), true);
  assert.equal(refreshStillValid(3, 4, 0), false);
  assert.equal(refreshStillValid(3, 3, 1), false);
});

test("queued tasks run one at a time, in order", async () => {
  const enqueue = createQueue();
  const log: string[] = [];
  const slow = enqueue(async () => {
    log.push("a start");
    await new Promise((r) => setTimeout(r, 20));
    log.push("a end");
  });
  const fast = enqueue(async () => {
    log.push("b");
  });
  await Promise.all([slow, fast]);
  assert.deepEqual(log, ["a start", "a end", "b"]);
});

test("a failed task does not stop the next, and its caller sees the failure", async () => {
  const enqueue = createQueue();
  const failed = enqueue(async () => {
    throw new Error("refused");
  });
  const next = enqueue(async () => "saved");
  await assert.rejects(failed, /refused/);
  assert.equal(await next, "saved");
});

class Stale extends Error {}
const isStale = (e: unknown) => e instanceof Stale;

test("a write that is not stale goes through once", async () => {
  const written: string[] = [];
  const out = await writeUnlessStale("a", async (v) => void written.push(v), isStale, async () => "fresh");
  assert.equal(out, "a");
  assert.deepEqual(written, ["a"]);
});

test("a stale write is rebuilt from what is stored and tried again", async () => {
  const written: string[] = [];
  let refusals = 2;
  let rebuilds = 0;
  const out = await writeUnlessStale(
    "old",
    async (v) => {
      written.push(v);
      if (refusals-- > 0) throw new Stale();
    },
    isStale,
    async () => `fresh${++rebuilds}`,
  );
  assert.equal(out, "fresh2");
  assert.deepEqual(written, ["old", "fresh1", "fresh2"]);
});

test("still stale after the last retry, or any other error, is thrown", async () => {
  let writes = 0;
  await assert.rejects(
    writeUnlessStale("v", async () => { writes++; throw new Stale(); }, isStale, async () => "w", 3),
    Stale,
  );
  assert.equal(writes, 4);
  let rebuilt = false;
  await assert.rejects(
    writeUnlessStale("v", async () => { throw new Error("offline"); }, isStale, async () => { rebuilt = true; return "w"; }),
    /offline/,
  );
  assert.equal(rebuilt, false);
});

test("a card whose history is refused stays, and the gap is reported", async () => {
  const saved: string[] = [];
  const gaps = await restoreInParts({
    card: async () => void saved.push("card"),
    history: async () => {
      throw new Error("offline");
    },
    notes: [
      { id: "uber", save: async () => void saved.push("uber") },
      {
        id: "resy",
        save: async () => {
          throw new Error("offline");
        },
      },
    ],
  });
  assert.deepEqual(saved, ["card", "uber"]);
  assert.deepEqual(gaps, { history: true, notes: ["resy"] });
  assert.match(restoreMessage([gaps]) ?? "", /^The card is back, but some credit history and notes/);
});

test("a card that is refused is thrown, and nothing after it is tried", async () => {
  let after = 0;
  await assert.rejects(
    restoreInParts({
      card: async () => {
        throw new Error("limit");
      },
      history: async () => void after++,
      notes: [{ id: "n", save: async () => void after++ }],
    }),
    /limit/,
  );
  assert.equal(after, 0);
});

test("an undo that put everything back says nothing", () => {
  assert.equal(restoreMessage([{ history: false, notes: [] }]), null);
  assert.match(
    restoreMessage([{ history: true, notes: [] }, { history: false, notes: [] }]) ?? "",
    /^The cards are back, but some credit history could/,
  );
});
