"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Card, PointBalance, Program, TrackerPrefs, UserCard } from "@/data/types";
import { CARDS, getCard } from "@/data/cards.seed";
import { cardLimit, hasFeature, type BillingInterval, type Plan } from "@/lib/plan";
import { autoFillDue, localDate, parseLocalDate } from "@/lib/credits/autofill";
import { openedDateProblem } from "@/lib/opened-date";
import { windowOffered } from "@/lib/credits";
import { forgetSessionFlags } from "@/lib/use-stored-flag";
import { forgetViewPreferences } from "@/lib/use-stored-value";
import {
  mergeValuations,
  valuationOf,
  type ResolvedValuation,
} from "@/lib/valuations";
import type { Valuations } from "@/lib/calculators/engine";
import { cleanPrefs, emptyState, MAX_ASSUMED, NOTE_MAX, type CreditUsage, type Notes, type Persisted } from "@/lib/data/schema";
import { matchCards } from "@/lib/search";
import { restoreInParts, restoreMessage, writeUnlessStale, type RestoreGaps } from "@/lib/data/sync";
import * as remote from "@/lib/data/remote";
import {
  clearHistory,
  historySnapshot,
  quietly,
  record,
  serverHistorySnapshot,
  subscribeHistory,
  type HistoryState,
} from "@/lib/data/history";
import { PROGRAM_LABELS } from "@/data/programs";
import { CARRY_RULES } from "@/data/credit-carryovers";
import { planCarryover } from "@/lib/credits/carryover";
import { supabase, SUPABASE_CONFIGURED } from "@/lib/data/supabase";
import {
  closeOffer,
  expectSignOut,
  forgetDeclinedImports,
  getAccount,
  getNotice,
  getOffer,
  getRemote,
  getServerSnapshot,
  getSnapshot,
  isLoaded,
  mutate,
  raiseSyncNotice,
  refreshed,
  reloadAccount,
  settled,
  showSaved,
  storedLocal,
  subscribe,
  switchToLocal,
  whenSignedOutElsewhere,
  type Account,
  type ImportOffer,
  type Notice,
} from "@/lib/data/store";

/**
 * The only data API the app uses. Pages and components never touch storage
 * or Supabase.
 *
 * Reads are hooks over an external store, so a change in one tab or one
 * component reaches every other. Writes are async, and every call site
 * awaiting them is what let Phase 6 add Supabase inside this directory
 * without touching a page.
 */

export type WalletEntry = { card: Card; userCard: UserCard };
export type { Account, ImportOffer, Notice };

/** Whether accounts are switched on for this build at all. */
export const ACCOUNTS_ENABLED = SUPABASE_CONFIGURED;

function useData() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * True until the state has been read: browser storage on the first frame,
 * or the account after a network round trip. The server cannot know either,
 * so the first paint is a skeleton rather than a guess that would be
 * replaced.
 */
export function useIsLoading(): boolean {
  return !useSyncExternalStore(
    subscribe,
    () => isLoaded(),
    () => false,
  );
}

/** What the shell must tell the user about saving, or null. */
export function useNotice(): Notice | null {
  return useSyncExternalStore(subscribe, getNotice, () => null);
}

/** The signed-in account, or null for the demo user. */
export function useAccount(): Account | null {
  return useSyncExternalStore(subscribe, getAccount, () => null);
}

/** The first-sign-in offer to copy this browser's wallet in, or null. */
export function useImportOffer(): ImportOffer | null {
  return useSyncExternalStore(subscribe, getOffer, () => null);
}

/* --- reads ---------------------------------------------------------------- */

function allEntries(data: Persisted): WalletEntry[] {
  return [...data.userCards]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((userCard) => ({ userCard, card: withPicks(getCard(userCard.cardId), userCard) }))
    .filter((e): e is WalletEntry => Boolean(e.card));
}

/**
 * The catalog card with the cardholder's category picks laid on it, so
 * rateFor and everything after it rank their card by their own choice. A
 * new object only when there are picks, so the catalog object is never
 * changed.
 */
function withPicks(card: Card | undefined, userCard: UserCard): Card | undefined {
  const picks = userCard.prefs?.earnChoices;
  if (!card || !card.chosenRates?.length || !picks) return card;
  return { ...card, picks };
}

/**
 * The cards the plan shows, in the user's order. Cards beyond the plan's
 * limit (Premium ended with more than the free limit saved) are kept but
 * left out here, so every screen agrees on which cards count. They come
 * back the moment Premium does. Memoised per snapshot so the array keeps
 * its identity between renders.
 */
const visibleMemo = new WeakMap<Persisted, WalletEntry[]>();
export function useWallet(): WalletEntry[] {
  const data = useData();
  let visible = visibleMemo.get(data);
  if (!visible) {
    visible = allEntries(data).slice(0, cardLimit(data.profile.plan));
    visibleMemo.set(data, visible);
  }
  return visible;
}

/** Every saved card, hidden or not. For the export, which must be complete. */
export function useWalletIncludingHidden(): WalletEntry[] {
  const data = useData();
  return useMemo(() => allEntries(data), [data]);
}

/** How many saved cards the plan is hiding. */
export function useHiddenCardCount(): number {
  const data = useData();
  return Math.max(0, data.userCards.length - cardLimit(data.profile.plan));
}

export function usePlan(): Plan {
  return useData().profile.plan;
}

export function useNotes(): Notes {
  return useData().notes;
}

/** One credit's note on one card, or "". */
export function useCreditNote(cardId: string, creditId: string): string {
  return useData().notes.credits[cardId]?.[creditId] ?? "";
}

/**
 * Saves a note: the general one when `cardId` is null, else one credit's
 * on one card. Empty text deletes it. Premium only; on Free nothing is
 * written, and the screens say why before anyone types. Resolves to
 * whether the note is saved, so the box never claims it when it is not.
 */
export async function setNote(cardId: string | null, creditId: string | null, text: string): Promise<boolean> {
  if (!hasFeature(getSnapshot().profile.plan, "notes")) return false;
  const body = text.slice(0, NOTE_MAX);
  return mutate(
    (s) => {
      if (!cardId || !creditId) {
        return s.notes.general === body ? s : { ...s, notes: { ...s.notes, general: body } };
      }
      if ((s.notes.credits[cardId]?.[creditId] ?? "") === body) return s;
      const row = { ...s.notes.credits[cardId] };
      if (body.trim() === "") delete row[creditId];
      else row[creditId] = body;
      const credits = { ...s.notes.credits, [cardId]: row };
      if (Object.keys(row).length === 0) delete credits[cardId];
      return { ...s, notes: { ...s.notes, credits } };
    },
    (r) => remote.saveNote(r, cardId, creditId, body),
  );
}

export function useCreditUsage(): CreditUsage {
  return useData().creditUsage;
}

export function usePointBalances(): PointBalance[] {
  return useData().pointBalances;
}

/**
 * Cents per point for every program: the user's own value where they set
 * one, CreditDash's default everywhere else.
 */
export function useValuations(): Valuations {
  const own = useData().valuations;
  return useMemo(() => mergeValuations(own), [own]);
}

/** One program's value and where it came from, for the "Your valuation" label. */
export function useValuation(program: Program): ResolvedValuation {
  return valuationOf(program, useData().valuations);
}

/** Programs being tracked on the Points page, in the order they were added. */
export function useTrackedPrograms(): Program[] {
  const balances = useData().pointBalances;
  return useMemo(() => balances.map((b) => b.program), [balances]);
}

/**
 * Cards matching a name or issuer, leaving out the given ids, with the site
 * search's shorthand and typo rules (QA-25). Searches the
 * catalog with data by default; the Wallet's add sheet passes ALL_CARDS so
 * cards added before their data can be picked too.
 */
export function searchCatalog(
  query: string,
  exclude: ReadonlySet<string>,
  cards: readonly Card[] = CARDS,
): Card[] {
  return matchCards(
    cards.filter((c) => !exclude.has(c.id)),
    query,
  );
}

/** Ids of every saved card, hidden or not, so nothing offers one twice. */
export function useOwnedCardIds(): ReadonlySet<string> {
  const data = useData();
  return useMemo(() => new Set(data.userCards.map((c) => c.cardId)), [data]);
}

/* --- writes --------------------------------------------------------------- */

/**
 * Adds cards to the end of the wallet, leaving out any already held. With
 * no card limit they go as one change; on Free, one at a time, so the ones
 * that fit are kept and the limit message names the first that does not.
 */
async function writeAddCards(cardIds: string[]): Promise<void> {
  const s = getSnapshot();
  const fresh = cardIds.filter((id) => !s.userCards.some((c) => c.cardId === id));
  if (hasFeature(s.profile.plan, "unlimited-cards")) return writeNewCards(fresh);
  for (const id of fresh) {
    const before = getSnapshot().userCards.length;
    await writeNewCards([id]);
    // Nothing added means the plan's limit or a refused write: stop there.
    if (getSnapshot().userCards.length === before) break;
  }
}

async function writeNewCards(cardIds: string[]): Promise<void> {
  let added: UserCard[] = [];
  await mutate(
    (s) => {
      const now = new Date();
      const ids = cardIds.filter((id) => !s.userCards.some((c) => c.cardId === id));
      if (ids.length === 0) return s;
      added = ids.map((cardId, i) => ({
        cardId,
        // The local date, not toISOString's UTC one, which is already
        // tomorrow on a US evening.
        openedOn: localDate(now),
        anniversaryMonth: now.getMonth() + 1,
        sortOrder: s.userCards.length + i,
        // A card added today has nothing new to report: only changes after
        // today put a dot on it.
        prefs: { changesSeen: localDate(now) },
      }));
      return { ...s, userCards: [...s.userCards, ...added] };
    },
    (r) => remote.addCards(r, added),
  );
}

async function writeRemoveCard(cardId: string): Promise<void> {
  const creditIds = new Set(getCard(cardId)?.credits.map((c) => c.id));
  await mutate(
    (s) => ({
      ...s,
      userCards: s.userCards
        .filter((c) => c.cardId !== cardId)
        // Close the gap so sortOrder stays contiguous.
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c, i) => ({ ...c, sortOrder: i })),
      // A removed card's credit history goes with it, as the database
      // cascade does, so both modes behave the same.
      creditUsage: Object.fromEntries(
        Object.entries(s.creditUsage).filter(([id]) => !creditIds.has(id)),
      ),
      // Its notes too, as the database cascade does.
      notes: {
        ...s.notes,
        credits: Object.fromEntries(Object.entries(s.notes.credits).filter(([id]) => id !== cardId)),
      },
    }),
    async (r, before, after) => {
      await remote.removeCard(r, cardId);
      // The card is gone from the database now, so a failed renumber must
      // not roll the screen back to showing it. A gap in sort_order is
      // closed on the next load anyway (loadAccount renumbers on read).
      try {
        await remote.saveOrder(r, before.userCards, after.userCards);
      } catch {
        // Order only; nothing the user would lose.
      }
    },
  );
}

/** Moves the card at `from` to `to`, renumbering the rest. */
export async function reorderCards(from: number, to: number): Promise<void> {
  await mutate(
    (s) => {
      const ordered = [...s.userCards].sort((a, b) => a.sortOrder - b.sortOrder);
      if (from < 0 || to < 0 || from >= ordered.length || to >= ordered.length) {
        return s;
      }
      const [moved] = ordered.splice(from, 1);
      ordered.splice(to, 0, moved);
      return {
        ...s,
        userCards: ordered.map((c, i) => ({ ...c, sortOrder: i })),
      };
    },
    (r, before, after) => remote.saveOrder(r, before.userCards, after.userCards),
  );
}

/**
 * Puts the wallet in the given order, by card id, in one write (the Edit
 * window saves this way). Cards not named, such as those hidden on Free,
 * keep their order after the named ones.
 */
async function writeCardOrder(ids: string[]): Promise<void> {
  await mutate(
    (s) => {
      const ordered = [...s.userCards].sort((a, b) => a.sortOrder - b.sortOrder);
      const named = ids
        .map((id) => ordered.find((c) => c.cardId === id))
        .filter((c): c is (typeof ordered)[number] => Boolean(c));
      const rest = ordered.filter((c) => !ids.includes(c.cardId));
      const next = [...named, ...rest];
      if (next.every((c, i) => c.sortOrder === i && ordered[i] === c)) return s;
      return { ...s, userCards: next.map((c, i) => ({ ...c, sortOrder: i })) };
    },
    (r, before, after) => remote.saveOrder(r, before.userCards, after.userCards),
  );
}

async function writeNickname(
  cardId: string,
  nickname: string,
): Promise<void> {
  const trimmed = nickname.trim();
  const value = trimmed === "" ? undefined : trimmed;
  await mutate(
    (s) => ({
      ...s,
      userCards: s.userCards.map((c) =>
        c.cardId === cardId ? { ...c, nickname: value } : c,
      ),
    }),
    (r) => remote.setNickname(r, cardId, value),
  );
}

/**
 * Sets the date a card was opened, from which its anniversary month and
 * day follow. Anniversary credits then reset on that day (see reset.ts).
 * `date` is a local "YYYY-MM-DD"; anything else is ignored, and so is a
 * date after today or before 1950 (QA-21): the field says why.
 */
async function writeAnniversary(cardId: string, date: string): Promise<void> {
  const d = parseLocalDate(date);
  if (!d || openedDateProblem(date, localDate(new Date()))) return;
  const month = d.getMonth() + 1;
  const day = d.getDate();
  await mutate(
    (s) => ({
      ...s,
      userCards: s.userCards.map((c) =>
        c.cardId === cardId ? { ...c, openedOn: date, anniversaryMonth: month, anniversaryDay: day } : c,
      ),
    }),
    (r) => remote.setAnniversary(r, cardId, date, month, day),
  );
}

/**
 * Changes how one card's Tracker is arranged. `update` gets the current
 * preferences (an empty object if none) and returns the new ones.
 */
async function writeTrackerPrefs(
  cardId: string,
  update: (prefs: TrackerPrefs) => TrackerPrefs,
): Promise<void> {
  let next: TrackerPrefs = {};
  await mutate(
    (s) => ({
      ...s,
      userCards: s.userCards.map((c) => {
        if (c.cardId !== cardId) return c;
        next = update(c.prefs ?? {});
        return { ...c, prefs: next };
      }),
    }),
    // Refused as stale (another tab or device saved this card's settings
    // first): re-read them, apply the same change to what is stored, show
    // that, and save again (QA-20, P2-01).
    (r) =>
      writeUnlessStale(
        next,
        (prefs) => remote.setPrefs(r, cardId, prefs),
        (e) => e instanceof remote.StalePrefs,
        async () => {
          const stored = cleanPrefs(await remote.readPrefs(r, cardId)) ?? {};
          const again = update(stored);
          showSaved((s) => ({
            ...s,
            userCards: s.userCards.map((c) => (c.cardId === cardId ? { ...c, prefs: again } : c)),
          }));
          return again;
        },
      ).then(() => undefined),
  );
}

/**
 * The holder has opened this card's details, so changes to our record up
 * to today are seen and its dot goes. One write, and only when called;
 * the Wallet calls it only when there was something unseen.
 */
export async function markCardChangesSeen(cardId: string, now = new Date()): Promise<void> {
  const today = localDate(now);
  await writeTrackerPrefs(cardId, (prefs) => ({ ...prefs, changesSeen: today }));
}

/**
 * Sets the cardholder's picks for one of the card's chosen-category rates
 * (Bank of America's 3% category, US Bank's two 5% categories). An empty
 * list goes back to the issuer's default.
 */
export async function setEarnChoice(
  cardId: string,
  rateId: string,
  optionIds: string[],
): Promise<void> {
  await setTrackerPrefs(cardId, (prefs) => {
    const earnChoices = { ...prefs.earnChoices };
    if (optionIds.length > 0) earnChoices[rateId] = [...new Set(optionIds)];
    else delete earnChoices[rateId];
    const out: TrackerPrefs = { ...prefs, earnChoices };
    if (Object.keys(earnChoices).length === 0) delete out.earnChoices;
    return out;
  });
}

/** Prefs with one credit's assumed keys changed, the entry dropped when empty. */
function withAssumed(
  prefs: TrackerPrefs,
  creditId: string,
  change: (keys: string[]) => string[],
): TrackerPrefs {
  const next = [...new Set(change(prefs.assumed?.[creditId] ?? []))].slice(-MAX_ASSUMED);
  const assumed = { ...prefs.assumed };
  if (next.length > 0) assumed[creditId] = next;
  else delete assumed[creditId];
  const out: TrackerPrefs = { ...prefs, assumed };
  if (Object.keys(assumed).length === 0) delete out.assumed;
  return out;
}

/**
 * The user vouches for periods auto-fill ticked: they stop being "assumed".
 * Also called when the user changes an assumed period by hand, since what
 * they set is then theirs, not a guess.
 */
export async function confirmCredit(cardId: string, creditId: string, keys: string[]): Promise<void> {
  const card = getSnapshot().userCards.find((c) => c.cardId === cardId);
  const current = card?.prefs?.assumed?.[creditId] ?? [];
  if (!keys.some((k) => current.includes(k))) return;
  await setTrackerPrefs(
    cardId,
    (p) => withAssumed(p, creditId, (ks) => ks.filter((k) => !keys.includes(k))),
    { label: `Updated ${creditName(creditId)}`, key: `credit:${creditId}` },
  );
}

let autoFilling = false;

/**
 * Ticks every auto-filled credit whose period has opened since it was last
 * filled, in this device's local time (lib/credits/autofill.ts). Premium
 * only: on Free the choices are kept but nothing is ticked. Safe to call as
 * often as you like; a run already going makes the next call return.
 *
 * Each period is written first and its `through` date moved on after, and
 * only if the write held, so a refused write is retried next time rather
 * than skipped.
 */
export async function runAutoFill(now = new Date()): Promise<void> {
  if (autoFilling || !isLoaded()) return;
  autoFilling = true;
  try {
    // Decide from the account itself, never this browser's saved copy, and
    // as it is now, not as this tab last read it (P2-01).
    await settled();
    await refreshed();
    const state = getSnapshot();
    if (!hasFeature(state.profile.plan, "autofill")) return;
    for (const userCard of state.userCards) {
      const entries = userCard.prefs?.autofill;
      const card = getCard(userCard.cardId);
      if (!entries || !card) continue;
      const hidden = new Set(userCard.prefs?.hidden ?? []);
      for (const [creditId, entry] of Object.entries(entries)) {
        const credit = card.credits.find((c) => c.id === creditId);
        // Hiding switches auto-fill off; this covers credits hidden before that.
        if (!credit || hidden.has(creditId)) continue;
        const options = {
          period: credit.period,
          resetBasis: credit.resetBasis,
          anniversaryMonth: userCard.anniversaryMonth,
          anniversaryDay: userCard.anniversaryDay,
        };
        const due = autoFillDue(options, entry, now);
        if (due.windows.length === 0) continue;
        let held = true;
        // What this run ticks is a guess until the user confirms it.
        const ticked: string[] = [];
        for (const window of due.windows) {
          // A limited-time credit is not ticked for periods after it ends.
          // `through` still moves on past them, so they are not retried.
          if (!windowOffered(credit, window)) continue;
          const used = getSnapshot().creditUsage[creditId]?.[window.key] ?? 0;
          if (used >= credit.amount) continue;
          await writeCreditUsed(creditId, window.key, credit.amount);
          if ((getSnapshot().creditUsage[creditId]?.[window.key] ?? 0) < credit.amount) {
            held = false;
            break;
          }
          ticked.push(window.key);
        }
        if (!held) continue;
        // Read afresh: the user may have switched it off meanwhile.
        const latest = getSnapshot().userCards.find((c) => c.cardId === userCard.cardId)?.prefs?.autofill?.[creditId];
        if (!latest) continue;
        await writeTrackerPrefs(userCard.cardId, (p) => ({
          ...withAssumed(p, creditId, (keys) => [...keys, ...ticked]),
          autofill: { ...p.autofill, [creditId]: { ...latest, through: due.through } },
        }));
      }
    }
  } finally {
    autoFilling = false;
  }
}

let carrying = false;

/**
 * Carries what users recorded on a retired credit to the credits that
 * replaced it (lib/credits/carryover.ts, data/credit-carryovers.ts). Runs
 * after the data loads, on this device, for every plan. Additive only:
 * the old records are never edited or removed; the copies are written
 * beside them, and the card's prefs mark each rule done once every write
 * held. Nothing to carry, nothing written: a wallet without the changed
 * cards costs one pass over its card list. Never on undo's history.
 */
export async function runCarryOver(): Promise<void> {
  if (carrying || !isLoaded()) return;
  carrying = true;
  try {
    // Decide from the account itself, never this browser's saved copy, and
    // as it is now, not as this tab last read it (P2-01).
    await settled();
    await refreshed();
    await quietly(async () => {
      for (const rule of CARRY_RULES) {
        const s = getSnapshot();
        const held = s.userCards.find((c) => c.cardId === rule.cardId);
        if (!held) continue;
        const plan = planCarryover(
          rule,
          s.creditUsage,
          held.prefs,
          s.notes.credits[rule.cardId],
          hasFeature(s.profile.plan, "notes"),
        );
        if (!plan) continue;
        for (const u of plan.usage) await writeCreditUsed(u.creditId, u.key, u.amount);
        // Mark it done only if every copy held; otherwise try next load.
        const now = getSnapshot().creditUsage;
        if (plan.usage.some((u) => (now[u.creditId]?.[u.key] ?? 0) !== u.amount)) continue;
        if (plan.note) {
          await setNote(rule.cardId, plan.note.to, plan.note.text);
          const copied = getSnapshot().notes.credits[rule.cardId]?.[plan.note.to] === plan.note.text;
          if (!copied) continue;
        }
        await writeTrackerPrefs(rule.cardId, (cur) => ({ ...cur, ...(plan.prefs as TrackerPrefs) }));
      }
    });
  } finally {
    carrying = false;
  }
}

/**
 * The dev toggle in Settings. Demo user only: a signed-in account's plan is
 * set by the server, and the database refuses any change from here.
 */
export async function setPlan(plan: Plan): Promise<void> {
  if (getAccount()) return;
  await mutate((s) => ({ ...s, profile: { ...s.profile, plan } }));
}

/**
 * Records dollars used against one period of one credit.
 *
 * The caller passes the period key because working it out needs the credit's
 * reset basis and the card's anniversary month, which belong to the Tracker's
 * view of a credit, not to storage. lib/credits/reset.ts produces it.
 */
async function writeCreditUsed(
  creditId: string,
  key: string,
  amount: number,
): Promise<void> {
  await mutate(
    (s) => {
      const row = { ...(s.creditUsage[creditId] ?? {}) };
      if (amount <= 0) {
        delete row[key];
      } else {
        row[key] = amount;
      }
      return { ...s, creditUsage: { ...s.creditUsage, [creditId]: row } };
    },
    (r, before) => remote.setCreditUsed(r, before.userCards, creditId, key, amount),
  );
}

async function writePointBalance(
  program: Program,
  balance: number,
): Promise<void> {
  await mutate(
    (s) => {
      // The local day, as addCard records it: in the evening in the US
      // toISOString is already tomorrow.
      const updatedAt = localDate(new Date());
      const existing = s.pointBalances.find((b) => b.program === program);
      const pointBalances = existing
        ? s.pointBalances.map((b) =>
            b.program === program ? { ...b, balance, updatedAt } : b,
          )
        : [...s.pointBalances, { program, balance, updatedAt }];
      return { ...s, pointBalances };
    },
    (r) => remote.setPointBalance(r, program, balance),
  );
}

async function writeValuation(
  program: Program,
  centsPerPoint: number,
): Promise<void> {
  await mutate(
    (s) => {
      const existing = s.valuations.find((v) => v.program === program);
      const valuations = existing
        ? s.valuations.map((v) =>
            v.program === program ? { ...v, centsPerPoint } : v,
          )
        : [...s.valuations, { program, centsPerPoint }];
      return { ...s, valuations };
    },
    (r) => remote.setValuation(r, program, centsPerPoint),
  );
}

/** Back to CreditDash's default for this program. */
async function writeClearValuation(program: Program): Promise<void> {
  await mutate(
    (s) => ({
      ...s,
      valuations: s.valuations.filter((v) => v.program !== program),
    }),
    (r) => remote.deleteValuation(r, program),
  );
}


/**
 * Stops tracking a program and forgets its balance. Its valuation stays,
 * because the calculators still use it.
 */
async function writeRemoveProgram(program: Program): Promise<void> {
  await mutate(
    (s) => ({
      ...s,
      pointBalances: s.pointBalances.filter((b) => b.program !== program),
    }),
    (r) => remote.deletePointBalance(r, program),
  );
}

/**
 * Empties the wallet, balances and valuations. Signed in, the account itself
 * remains and keeps its plan; deleteAccount removes the account too.
 */
export async function deleteEverything(): Promise<void> {
  await mutate(
    (s) => ({ ...emptyState(), profile: s.profile }),
    (r) => remote.clearAccount(r),
  );
  clearHistory();
}

/* --- undo and redo -------------------------------------------------------- */

/*
 * Every change the user makes goes through one of the functions below,
 * each recording how to reverse itself (lib/data/history.ts). The write*
 * functions above do the work and record nothing; undo and redo replay
 * through them.
 */

export { undo, redo } from "@/lib/data/history";
export type { HistoryEvent, HistoryState } from "@/lib/data/history";

/** What can be undone or redone, and the last thing that happened. */
export function useHistory(): HistoryState {
  return useSyncExternalStore(subscribeHistory, historySnapshot, serverHistorySnapshot);
}

const CREDIT_NAMES = new Map(CARDS.flatMap((card) => card.credits.map((c) => [c.id, c.name] as const)));

function creditName(creditId: string): string {
  return CREDIT_NAMES.get(creditId) ?? "a credit";
}

function cardName(cardId: string): string {
  const held = getSnapshot().userCards.find((c) => c.cardId === cardId);
  return held?.nickname ?? getCard(cardId)?.name ?? "a card";
}

function programName(program: Program): string {
  return PROGRAM_LABELS[program] ?? program;
}

/**
 * Runs a write and, if it changed anything (a refused write rolls back to
 * the same state), records it.
 */
async function tracked(
  label: string,
  key: string | undefined,
  run: () => Promise<void>,
  reverse: () => Promise<void>,
): Promise<void> {
  const before = getSnapshot();
  await run();
  if (getSnapshot() !== before) record(label, reverse, run, key);
}

export async function setCreditUsed(creditId: string, key: string, amount: number): Promise<void> {
  const prev = getSnapshot().creditUsage[creditId]?.[key] ?? 0;
  await tracked(
    `Updated ${creditName(creditId)}`,
    `credit:${creditId}`,
    () => writeCreditUsed(creditId, key, amount),
    () => writeCreditUsed(creditId, key, prev),
  );
}

function prefsOf(cardId: string): TrackerPrefs {
  return getSnapshot().userCards.find((c) => c.cardId === cardId)?.prefs ?? {};
}

/** `cur` with the named fields taken from `from`, absent ones removed. */
function withFields(cur: TrackerPrefs, from: TrackerPrefs, keys: (keyof TrackerPrefs)[]): TrackerPrefs {
  const out: Record<string, unknown> = { ...cur };
  for (const k of keys) {
    if (from[k] === undefined) delete out[k];
    else out[k] = from[k];
  }
  return out as TrackerPrefs;
}

/**
 * Changes how one card's Tracker is arranged. `update` gets the current
 * preferences (an empty object if none) and returns the new ones. Undo
 * puts back only the fields this change touched, so auto-fill's own
 * progress made meanwhile is kept.
 */
export async function setTrackerPrefs(
  cardId: string,
  update: (prefs: TrackerPrefs) => TrackerPrefs,
  options: { label?: string; key?: string } = {},
): Promise<void> {
  const prev = prefsOf(cardId);
  const before = getSnapshot();
  await writeTrackerPrefs(cardId, update);
  if (getSnapshot() === before) return;
  const next = prefsOf(cardId);
  const keys = [...new Set([...Object.keys(prev), ...Object.keys(next)])].filter(
    (k) => JSON.stringify(prev[k as keyof TrackerPrefs]) !== JSON.stringify(next[k as keyof TrackerPrefs]),
  ) as (keyof TrackerPrefs)[];
  if (keys.length === 0) return;
  const label =
    options.label ??
    (keys.includes("earnChoices")
      ? `Changed category picks on ${cardName(cardId)}`
      : keys.includes("autofill")
        ? `Changed auto-fill on ${cardName(cardId)}`
        : `Changed the Tracker layout for ${cardName(cardId)}`);
  record(
    label,
    () => writeTrackerPrefs(cardId, (cur) => withFields(cur, prev, keys)),
    () => writeTrackerPrefs(cardId, (cur) => withFields(cur, next, keys)),
    options.key ?? `prefs:${cardId}`,
  );
}

type Opened = { openedOn: string; month: number; day: number | undefined };

function openedOf(cardId: string): Opened | null {
  const c = getSnapshot().userCards.find((x) => x.cardId === cardId);
  return c ? { openedOn: c.openedOn, month: c.anniversaryMonth, day: c.anniversaryDay } : null;
}

/** Writes an opened date exactly as given, day included or cleared. */
async function writeOpened(cardId: string, o: Opened): Promise<void> {
  await mutate(
    (s) => ({
      ...s,
      userCards: s.userCards.map((c) => {
        if (c.cardId !== cardId) return c;
        const next = { ...c, openedOn: o.openedOn, anniversaryMonth: o.month, anniversaryDay: o.day };
        if (o.day === undefined) delete next.anniversaryDay;
        return next;
      }),
    }),
    (r) => remote.setAnniversary(r, cardId, o.openedOn, o.month, o.day ?? null),
  );
}

/**
 * Sets the date a card was opened, from which its anniversary month and
 * day follow. Anniversary credits then reset on that day (see reset.ts).
 * `date` is a local "YYYY-MM-DD"; anything else is ignored.
 */
export async function setAnniversary(cardId: string, date: string): Promise<void> {
  const prev = openedOf(cardId);
  if (!prev) return;
  await tracked(
    `Changed the opened date for ${cardName(cardId)}`,
    `opened:${cardId}`,
    () => writeAnniversary(cardId, date),
    () => writeOpened(cardId, prev),
  );
}

/**
 * Clears the exact opened day (the date field's clear button), so the
 * field is empty again and credits reset on the 1st. The month and year
 * stay, so earlier years in the switcher and their history are kept.
 */
export async function clearOpenedDay(cardId: string): Promise<void> {
  const prev = openedOf(cardId);
  if (!prev || prev.day === undefined) return;
  await tracked(
    `Cleared the opened date for ${cardName(cardId)}`,
    `opened:${cardId}`,
    () => writeOpened(cardId, { ...prev, day: undefined }),
    () => writeOpened(cardId, prev),
  );
}

export async function setNickname(cardId: string, nickname: string): Promise<void> {
  const prev = getSnapshot().userCards.find((c) => c.cardId === cardId)?.nickname ?? "";
  await tracked(
    `Renamed ${getCard(cardId)?.name ?? "a card"}`,
    `nickname:${cardId}`,
    () => writeNickname(cardId, nickname),
    () => writeNickname(cardId, prev),
  );
}

function orderedIds(): string[] {
  return [...getSnapshot().userCards].sort((a, b) => a.sortOrder - b.sortOrder).map((c) => c.cardId);
}

/**
 * Puts the wallet in the given order, by card id, in one write (the Edit
 * window saves this way). Cards not named, such as those hidden on Free,
 * keep their order after the named ones.
 */
export async function setCardOrder(ids: string[]): Promise<void> {
  const prev = orderedIds();
  await tracked(
    "Reordered your cards",
    undefined,
    () => writeCardOrder(ids),
    () => writeCardOrder(prev),
  );
}

/** Adds several cards in the order given, as one step to undo. */
export async function addCards(cardIds: string[]): Promise<void> {
  const held = new Set(orderedIds());
  await quietly(() => writeAddCards(cardIds));
  const added = orderedIds().filter((id) => !held.has(id));
  if (added.length === 0) return;
  record(
    added.length === 1 ? `Added ${cardName(added[0])}` : `Added ${added.length} cards`,
    async () => {
      for (const id of added) await writeRemoveCard(id);
    },
    () => writeAddCards(added),
  );
}

export async function addCard(cardId: string): Promise<void> {
  await addCards([cardId]);
}

/** Everything a removed card takes with it, to put it back. */
type RemovedCard = {
  userCard: UserCard;
  usage: CreditUsage;
  notes: Record<string, string>;
};

function captureCard(cardId: string): RemovedCard | null {
  const s = getSnapshot();
  const userCard = s.userCards.find((c) => c.cardId === cardId);
  if (!userCard) return null;
  const creditIds = new Set(getCard(cardId)?.credits.map((c) => c.id));
  return {
    userCard,
    usage: Object.fromEntries(Object.entries(s.creditUsage).filter(([id]) => creditIds.has(id))),
    notes: s.notes.credits[cardId] ?? {},
  };
}

/**
 * Puts removed cards back, lowest position first so each lands where it
 * was. Says so once, at the end, if any history or notes did not come back
 * (P2-05): a later card saving cleanly would clear a notice raised sooner.
 */
async function restoreCards(cards: RemovedCard[]): Promise<RestoreGaps[]> {
  const gaps: RestoreGaps[] = [];
  for (const c of [...cards].sort((a, b) => a.userCard.sortOrder - b.userCard.sortOrder)) {
    gaps.push(await restoreCard(c));
  }
  return gaps;
}

function reportGaps(gaps: RestoreGaps[]) {
  const message = restoreMessage(gaps);
  if (message) raiseSyncNotice(message);
}

/**
 * Puts a removed card back where it was, with its history and notes.
 * Returns what did not come back; that is taken off the screen too, so the
 * Tracker never shows ticks the account does not hold.
 */
async function restoreCard(c: RemovedCard): Promise<RestoreGaps> {
  const id = c.userCard.cardId;
  let gaps: RestoreGaps = { history: false, notes: [] };
  await mutate(
    (s) => {
      if (s.userCards.some((x) => x.cardId === id)) return s;
      const shifted = s.userCards.map((x) =>
        x.sortOrder >= c.userCard.sortOrder ? { ...x, sortOrder: x.sortOrder + 1 } : x,
      );
      const userCards = [...shifted, c.userCard]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((x, i) => ({ ...x, sortOrder: i }));
      return {
        ...s,
        userCards,
        creditUsage: { ...s.creditUsage, ...c.usage },
        notes:
          Object.keys(c.notes).length > 0
            ? { ...s.notes, credits: { ...s.notes.credits, [id]: c.notes } }
            : s.notes,
      };
    },
    async (r, before, after) => {
      const placed = after.userCards.find((x) => x.cardId === id)!;
      gaps = await restoreInParts({
        card: () => remote.restoreCard(r, placed),
        history: () => remote.restoreUsage(r, id, c.usage),
        notes: Object.entries(c.notes).map(([creditId, body]) => ({
          id: creditId,
          save: () => remote.saveNote(r, id, creditId, body),
        })),
      });
      if (gaps.history || gaps.notes.length > 0) {
        const lost = gaps;
        showSaved((s) => {
          const notes = { ...s.notes.credits[id] };
          for (const creditId of lost.notes) delete notes[creditId];
          return {
            ...s,
            creditUsage: lost.history
              ? Object.fromEntries(Object.entries(s.creditUsage).filter(([creditId]) => !(creditId in c.usage)))
              : s.creditUsage,
            notes: { ...s.notes, credits: { ...s.notes.credits, [id]: notes } },
          };
        });
      }
      try {
        await remote.saveOrder(r, before.userCards, after.userCards);
      } catch {
        // Order only; closed on the next load.
      }
    },
  );
  return gaps;
}

/**
 * Removes several cards, as one step to undo. Each one's credit history
 * and notes go with it, and come back with an undo.
 */
export async function removeCards(cardIds: string[]): Promise<void> {
  const captured = cardIds.map(captureCard).filter((c): c is RemovedCard => c !== null);
  await quietly(async () => {
    for (const id of cardIds) await writeRemoveCard(id);
  });
  const held = new Set(orderedIds());
  const removed = captured.filter((c) => !held.has(c.userCard.cardId));
  if (removed.length === 0) return;
  record(
    removed.length === 1
      ? `Removed ${removed[0].userCard.nickname ?? getCard(removed[0].userCard.cardId)?.name ?? "a card"}`
      : `Removed ${removed.length} cards`,
    async () => reportGaps(await restoreCards(removed)),
    async () => {
      for (const c of removed) await writeRemoveCard(c.userCard.cardId);
    },
  );
}

export async function removeCard(cardId: string): Promise<void> {
  await removeCards([cardId]);
}

/**
 * Saves the Wallet's Edit window: the new order, then any removals, as one
 * step to undo, so undoing puts removed cards back exactly where they were.
 */
export async function saveWalletEdit(order: string[], removing: string[]): Promise<void> {
  const prevOrder = orderedIds();
  const captured = removing.map(captureCard).filter((c): c is RemovedCard => c !== null);
  const kept = order.filter((id) => !removing.includes(id));
  await quietly(async () => {
    await writeCardOrder(kept);
    for (const id of removing) await writeRemoveCard(id);
  });
  const held = new Set(orderedIds());
  const removed = captured.filter((c) => !held.has(c.userCard.cardId));
  const reordered = orderedIds().join() !== prevOrder.filter((id) => held.has(id)).join();
  if (removed.length === 0 && !reordered) return;
  record(
    removed.length === 0
      ? "Reordered your cards"
      : removed.length === 1
        ? `Removed ${removed[0].userCard.nickname ?? getCard(removed[0].userCard.cardId)?.name ?? "a card"}`
        : `Removed ${removed.length} cards`,
    async () => {
      const gaps = await restoreCards(removed);
      await writeCardOrder(prevOrder);
      reportGaps(gaps);
    },
    async () => {
      await writeCardOrder(kept);
      for (const c of removed) await writeRemoveCard(c.userCard.cardId);
    },
  );
}

function balanceOf(program: Program): number | null {
  return getSnapshot().pointBalances.find((b) => b.program === program)?.balance ?? null;
}

export async function setPointBalance(program: Program, balance: number): Promise<void> {
  const prev = balanceOf(program);
  await tracked(
    `Updated your ${programName(program)} balance`,
    `balance:${program}`,
    () => writePointBalance(program, balance),
    () => (prev === null ? writeRemoveProgram(program) : writePointBalance(program, prev)),
  );
}

/**
 * Starts tracking programs on the Points page, as one step to undo. A
 * tracked program is one with a balance row, so adding one writes a
 * balance of zero; programs already tracked keep their balance.
 */
export async function addPrograms(programs: Program[]): Promise<void> {
  const fresh = programs.filter((p) => balanceOf(p) === null);
  await quietly(async () => {
    for (const program of fresh) await writePointBalance(program, 0);
  });
  const added = fresh.filter((p) => balanceOf(p) !== null);
  if (added.length === 0) return;
  record(
    added.length === 1 ? `Added ${programName(added[0])}` : `Added ${added.length} programs`,
    async () => {
      for (const p of added) await writeRemoveProgram(p);
    },
    async () => {
      for (const p of added) await writePointBalance(p, 0);
    },
  );
}

/**
 * Stops tracking a program and forgets its balance. Its valuation stays,
 * because the calculators still use it. Undo brings the balance back.
 */
export async function removeProgram(program: Program): Promise<void> {
  const prev = balanceOf(program);
  await tracked(
    `Removed ${programName(program)}`,
    undefined,
    () => writeRemoveProgram(program),
    () => (prev === null ? Promise.resolve() : writePointBalance(program, prev)),
  );
}

function storedValuation(program: Program): number | null {
  return getSnapshot().valuations.find((v) => v.program === program)?.centsPerPoint ?? null;
}

export async function setValuation(program: Program, centsPerPoint: number): Promise<void> {
  const prev = storedValuation(program);
  await tracked(
    `Changed what ${programName(program)} points are worth`,
    `valuation:${program}`,
    () => writeValuation(program, centsPerPoint),
    () => (prev === null ? writeClearValuation(program) : writeValuation(program, prev)),
  );
}

/** Back to CreditDash's default for this program. */
export async function clearValuation(program: Program): Promise<void> {
  const prev = storedValuation(program);
  await tracked(
    `Changed what ${programName(program)} points are worth`,
    `valuation:${program}`,
    () => writeClearValuation(program),
    () => (prev === null ? Promise.resolve() : writeValuation(program, prev)),
  );
}

/* --- accounts ------------------------------------------------------------- */

/** Where sign-in returns to. Must be in Supabase's Redirect URLs. */
function callbackUrl() {
  return `${window.location.origin}/auth/callback`;
}

/**
 * Starts downloading the Supabase client without using it, so a sign-in
 * button pressed a moment later does not wait on it. For the sign-in page
 * only; every other page leaves signed-out visitors without it.
 */
export function prepareSignIn(): void {
  void supabase();
}

/**
 * Sends the browser to Google. Resolves only if it could not.
 *
 * With a Google client ID in the build, sign-in goes through this site's
 * own routes (/auth/google/start, then /auth/google; lib/auth/google.ts),
 * so Google's screen names creditdash.co rather than the Supabase project.
 * Otherwise, Supabase's own redirect flow.
 */
export async function signInWithGoogle(): Promise<string | null> {
  if (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    // A route handler, not a page: it needs a real navigation.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${window.location.origin}/auth/google/start`);
    return new Promise<string | null>(() => {});
  }
  const db = await supabase();
  if (!db) return "Accounts are not switched on in this build.";
  const { error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl() },
  });
  return error ? "Google sign-in could not start. Try again in a moment." : null;
}

/**
 * Emails a one-time sign-in link and, in the same email, a 6-digit code
 * (the template prints `{{ .Token }}`). The link suits a computer; the code
 * suits a phone, where a mail app often opens the link in a different
 * browser, which cannot finish the sign-in. Returns an error, or null.
 */
export async function sendSignInLink(
  email: string,
  captchaToken?: string,
): Promise<string | null> {
  const db = await supabase();
  if (!db) return "Accounts are not switched on in this build.";
  const { error } = await db.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: callbackUrl(), captchaToken },
  });
  if (!error) return null;
  if (error.status === 429) {
    return "Too many links were sent just now. Wait a few minutes, then try again.";
  }
  if (/captcha/i.test(error.message)) return BOT_CHECK_FAILED;
  return "That link could not be sent. Check the address and try again.";
}

/** Shown when Turnstile could not vouch for this browser (lib/turnstile.ts). */
export const BOT_CHECK_FAILED =
  "This browser could not be checked just now, so no email was sent. Reload the page and try again, or continue with Google.";

/**
 * Signs in with the code from the sign-in email. On success the session
 * cookie is set in this browser, and the caller loads /wallet so the store
 * starts in account mode exactly as it does after the email link.
 */
export async function verifySignInCode(
  email: string,
  code: string,
  captchaToken?: string,
): Promise<string | null> {
  const db = await supabase();
  if (!db) return "Accounts are not switched on in this build.";
  const token = code.replace(/\D/g, "");
  if (token.length < 6) return "Type all 6 digits of the code from the email.";
  // The token rides along in case Supabase checks it here too; where it
  // does not, it is ignored.
  const { error } = await db.auth.verifyOtp({
    email: email.trim(),
    token,
    type: "email",
    options: { captchaToken },
  });
  if (!error) return null;
  if (error.status === 429) {
    return "Too many tries just now. Wait a few minutes, then send yourself a new code.";
  }
  if (/captcha/i.test(error.message)) return BOT_CHECK_FAILED;
  return "That code is wrong or has expired. Check the latest email, or send a new code.";
}

// A session that ends in another tab, or cannot be refreshed, leaves this
// tab on the demo: its undo steps and session flags were the account's.
whenSignedOutElsewhere(() => {
  clearHistory();
  forgetSessionFlags();
});

export async function signOut(): Promise<void> {
  expectSignOut();
  await (await supabase())?.auth.signOut();
  forgetViewPreferences();
  forgetDeclinedImports();
  // Last of the three: it also tells every stored flag on screen to re-read.
  forgetSessionFlags();
  clearHistory();
  switchToLocal();
}

/**
 * Copies this browser's wallet into the signed-in account, up to the plan's
 * card limit. Returns how many cards came across and how many did not fit.
 */
export async function importBrowserWallet(): Promise<
  { imported: number; skipped: number } | { error: string }
> {
  const r = getRemote();
  const local = storedLocal();
  if (!r || !local) return { error: "There is nothing in this browser to bring over." };
  try {
    const plan = getSnapshot().profile.plan;
    const result = await remote.importState(r, local, cardLimit(plan));
    closeOffer(true);
    await reloadAccount();
    clearHistory();
    return result;
  } catch (e) {
    // A partial import is still worth showing; reload whatever landed.
    await reloadAccount();
    return {
      error:
        e instanceof remote.SyncError
          ? e.message
          : "The import did not finish. Check your connection and try again.",
    };
  }
}

/** Declines the import for this account, in this browser. */
export function declineImport() {
  closeOffer(true);
}

/**
 * Deletes the account and everything in it. The database removes every row
 * by cascade when the auth user goes, which only the server can do, so this
 * asks the server route to do it on the signed-in user's behalf.
 */
export async function deleteAccount(): Promise<string | null> {
  const token = await accessToken();
  if (!token) return "You are not signed in.";

  const res = await fetch("/api/account", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 502) {
    return "Your Premium subscription could not be cancelled just now, so the account was kept. Nothing was removed. Try again in a moment.";
  }
  if (!res.ok) {
    return "Your account could not be deleted just now. Nothing was removed. Try again in a moment.";
  }
  await signOut();
  return null;
}

/* --- billing -------------------------------------------------------------- */

/** The signed-in user's access token, for the server routes. */
async function accessToken(): Promise<string | null> {
  const db = await supabase();
  const { data } = (await db?.auth.getSession()) ?? { data: { session: null } };
  return data.session?.access_token ?? null;
}

const BILLING_ERRORS: Record<string, string> = {
  already_premium: "This account already has Premium. Reload the page to see it.",
  already_subscribed:
    "This account already has a subscription, so nothing new was started. Open Manage billing in Settings to see it.",
  not_configured: "Payments are not switched on yet.",
  no_price: "Payments are not switched on yet.",
  no_customer: "There is no billing on this account yet.",
};

/**
 * Asks the server for a Stripe page (Checkout or the Customer Portal) and
 * sends the browser there. Resolves only if it could not, with the reason.
 */
async function goToStripe(path: "checkout" | "portal", interval?: BillingInterval): Promise<string> {
  const token = await accessToken();
  if (!token) return "Sign in first, so Premium has an account to belong to.";
  try {
    const res = await fetch(`/api/billing/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(interval ? { interval } : {}),
    });
    const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (res.ok && body.url) {
      window.location.assign(body.url);
      // Never resolves on success: the page is leaving.
      return new Promise<string>(() => {});
    }
    return (
      (body.error && BILLING_ERRORS[body.error]) ??
      "Stripe could not be reached just now. Nothing was charged. Try again in a moment."
    );
  } catch {
    return "Stripe could not be reached just now. Check your connection and try again.";
  }
}

/** Sends the signed-in user to Stripe Checkout for Premium, monthly or yearly. */
export function startCheckout(interval: BillingInterval = "month"): Promise<string> {
  return goToStripe("checkout", interval);
}

/** Sends the signed-in user to Stripe's portal to cancel or change their card. */
export function openBillingPortal(): Promise<string> {
  return goToStripe("portal");
}

/**
 * After Checkout, Stripe tells the server by webhook, which usually lands
 * within a few seconds of the browser coming back. Re-reads the account
 * until the plan shows Premium, or gives up after about 20 seconds.
 */
export async function waitForPremium(): Promise<boolean> {
  for (let i = 0; i < 10; i++) {
    await reloadAccount();
    if (getSnapshot().profile.plan === "premium") return true;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}

/** Re-reads the account, after coming back from the billing portal. */
export async function refreshAccount(): Promise<void> {
  await reloadAccount();
}

/** CSV of the wallet, for the Settings export. */
export function walletToCsv(entries: WalletEntry[]): string {
  const rows = [
    ["card", "issuer", "nickname", "annual_fee", "program", "opened_on"],
    ...entries.map(({ card, userCard }) => [
      card.name,
      card.issuer,
      userCard.nickname ?? "",
      String(card.annualFee),
      card.program,
      userCard.openedOn,
    ]),
  ];
  return rows.map((r) => r.map(csvCell).join(",")).join("\n");
}

/**
 * One quoted CSV cell. A cell a spreadsheet would read as a formula (it
 * starts with = + - @, a tab or a return) gets a leading apostrophe, so a
 * nickname is always shown as text, never run.
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Resolves once the state is the account's own, not this browser's saved copy. */
export function whenAccountReady(): Promise<void> {
  return settled();
}

/** The current plan, read outside React (UpgradeRunner). */
export function currentPlan(): Plan {
  return getSnapshot().profile.plan;
}
