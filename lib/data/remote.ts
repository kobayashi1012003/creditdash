"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PointBalance, Program, TrackerPrefs, UserCard } from "@/data/types";
import { getCard } from "@/data/cards.seed";
import { pageLeaving, sendNow } from "@/lib/data/supabase";
import { cardCount, FREE_CARD_LIMIT } from "@/lib/plan";
import { localDate } from "@/lib/credits/autofill";
import { DEFAULT_CPP, isProgram } from "@/data/programs";
import { cleanUserCard, SCHEMA_VERSION, type CreditUsage, type Notes, type Persisted } from "@/lib/data/schema";

/**
 * The Supabase side of lib/data: reading an account into the same Persisted
 * shape browser storage uses, and one function per kind of write.
 *
 * Every query names its user_id even though Row Level Security would refuse
 * anything else. RLS is the guarantee; the filter keeps each query's intent
 * readable and lets Postgres use the index.
 */

export type Remote = {
  db: SupabaseClient;
  userId: string;
  /** cardId to user_cards.id. The UI knows cards by catalog id only. */
  rowIds: Map<string, string>;
  /**
   * cardId to user_cards.prefs_rev, the count of changes to its credit_prefs
   * as this tab last saw it (migration 20261219062901). Absent for a card
   * when the column is not there yet; its settings then save as before.
   */
  prefsRev: Map<string, number>;
  /** The session's current access token, for sendNow. */
  token: () => string | null;
};

/** A write the database refused, worded for the person who made it. */
export class SyncError extends Error {}

/**
 * A card's settings were saved elsewhere since this tab read them, so this
 * tab's copy was refused rather than written over them (QA-20, P2-01).
 */
export class StalePrefs extends Error {}

/** The revision in a user_cards row, if the column exists. */
function revOf(row: { prefs_rev?: unknown } | null | undefined): number | undefined {
  return typeof row?.prefs_rev === "number" ? row.prefs_rev : undefined;
}

/** Records a card's revision, or forgets it when the row has none. */
function noteRev(r: Remote, cardId: string, row: { prefs_rev?: unknown } | null | undefined) {
  const rev = revOf(row);
  if (rev === undefined) r.prefsRev.delete(cardId);
  else r.prefsRev.set(cardId, rev);
}

const NOT_SAVED = "That change did not save to your account. Check your connection and try again.";

/** The database row of a card in this account, or a SyncError: never a blank id. */
function rowId(r: Remote, cardId: string): string {
  const id = r.rowIds.get(cardId);
  if (!id) throw new SyncError(NOT_SAVED);
  return id;
}

/** An update that changed no row did not save, even without an error. */
function checkUpdated(res: { error: { message: string; hint?: string | null } | null; data: unknown[] | null }) {
  check(res.error);
  if (!res.data || res.data.length === 0) throw new SyncError(NOT_SAVED);
}

function check(error: { message: string; hint?: string | null } | null) {
  if (!error) return;
  if (error.hint === "card_limit") {
    throw new SyncError(
      `The free plan holds ${cardCount(FREE_CARD_LIMIT)}, so that card was not added. ` +
        `Remove ${FREE_CARD_LIMIT === 1 ? "the one you have" : "one"} first, or move to Premium.`,
    );
  }
  // Per-user row caps (migration 20261128000000), far above real use.
  if (error.hint === "row_limit") {
    throw new SyncError(
      "That change did not save: this account has reached its storage limit. Write to hello@creditdash.co and it can be raised.",
    );
  }
  throw new SyncError(NOT_SAVED);
}

type UsageRow = { credit_id: string; period_key: string; amount_used: number | string };

/**
 * Every credit_usage row, read a page at a time. Supabase returns at most
 * 1,000 rows a request, and with year history a wallet passes that in a
 * couple of years; a single read would silently drop the rest, and the
 * Tracker would show ticked periods as unused. Pages follow the primary key
 * so none is skipped or read twice, and the loop runs until the exact count
 * is reached, whatever the project's row cap is set to.
 */
async function allUsage(
  db: SupabaseClient,
  userId: string,
): Promise<{ data: UsageRow[] | null; error: { message: string } | null }> {
  const PAGE = 1000;
  const rows: UsageRow[] = [];
  let total: number | null = null;
  // Bounded, so a count that never matches cannot loop forever.
  for (let page = 0; page < 200; page++) {
    const res = await db
      .from("credit_usage")
      .select("credit_id, period_key, amount_used", page === 0 ? { count: "exact" } : undefined)
      .eq("user_id", userId)
      .order("user_card_id")
      .order("credit_id")
      .order("period_key")
      .range(rows.length, rows.length + PAGE - 1);
    if (res.error) return { data: null, error: res.error };
    if (page === 0) total = res.count;
    rows.push(...(res.data as UsageRow[]));
    if (res.data.length === 0) break;
    if (total !== null ? rows.length >= total : res.data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

export async function loadAccount(db: SupabaseClient, userId: string) {
  const [profile, cards, usage, balances, valuations, subs, noteRows] = await Promise.all([
    // Only what the app uses. Every migration naming these has run.
    db.from("profiles").select("plan, premium_gift, is_admin").eq("user_id", userId).maybeSingle(),
    db
      .from("user_cards")
      // "*" so a database without the anniversary_day and credit_prefs
      // migration still loads; the fields are simply absent.
      .select("*")
      .eq("user_id", userId)
      .order("sort_order"),
    allUsage(db, userId),
    db
      .from("point_balances")
      .select("program, balance, updated_at")
      .eq("user_id", userId),
    db.from("valuations").select("program, cents_per_point").eq("user_id", userId),
    db
      .from("subscriptions")
      .select("status, current_period_end, cancel_at_period_end")
      .eq("user_id", userId)
      .order("current_period_end", { ascending: false, nullsFirst: false })
      .limit(1),
    db.from("notes").select("note_key, body").eq("user_id", userId),
  ]);
  for (const r of [profile, cards, usage, balances, valuations]) check(r.error);

  const rowIds = new Map<string, string>();
  const prefsRev = new Map<string, number>();
  const userCards: UserCard[] = (cards.data ?? []).map((c, i) => {
    rowIds.set(c.card_id, c.id);
    const rev = revOf(c);
    if (rev !== undefined) prefsRev.set(c.card_id, rev);
    return cleanUserCard({
      cardId: c.card_id,
      nickname: c.nickname ?? undefined,
      openedOn: c.opened_on,
      anniversaryMonth: c.anniversary_month,
      anniversaryDay: c.anniversary_day ?? undefined,
      // Renumbered on read, so a gap left by a failed write cannot leak into
      // the drag-and-drop indices.
      sortOrder: i,
      prefs: c.credit_prefs ?? undefined,
    });
  });

  const creditUsage: CreditUsage = {};
  for (const u of usage.data ?? []) {
    (creditUsage[u.credit_id] ??= {})[u.period_key] = Number(u.amount_used);
  }

  // A row for a program this build does not know is skipped, not shown
  // with no name.
  const pointBalances: PointBalance[] = (balances.data ?? [])
    .filter((b) => isProgram(b.program))
    .map((b) => ({
      program: b.program as Program,
      balance: Number(b.balance),
      // The local day, as the store writes it, not the UTC one.
      updatedAt: Number.isNaN(Date.parse(String(b.updated_at)))
        ? String(b.updated_at).slice(0, 10)
        : localDate(new Date(String(b.updated_at))),
    }));

  // The table holds the user's own values only, as browser storage now does;
  // defaults are filled in at read time by lib/valuations.ts.
  const ownValuations = (valuations.data ?? [])
    .filter((v) => isProgram(v.program))
    .map((v) => ({
      program: v.program as Program,
      centsPerPoint: Number(v.cents_per_point),
    }));
  // Notes are kept apart from the account's other reads: until the notes
  // migration has run the table is missing, and that must not stop an
  // account loading. The notes are then simply empty.
  const notes: Notes = { general: "", credits: {} };
  for (const n of noteRows.error ? [] : (noteRows.data ?? [])) {
    if (n.note_key === "general") {
      notes.general = n.body;
      continue;
    }
    const [cardId, creditId] = String(n.note_key).split(":");
    if (cardId && creditId) (notes.credits[cardId] ??= {})[creditId] = n.body;
  }

  const state: Persisted = {
    version: SCHEMA_VERSION,
    profile: { plan: profile.data?.plan === "premium" ? "premium" : "free" },
    userCards,
    creditUsage,
    pointBalances,
    valuations: ownValuations,
    notes,
  };
  // Billing is shown, never relied on: a failed read leaves Settings
  // without a renewal date, not the account unloadable.
  const sub = subs.error ? null : subs.data?.[0];
  const billing: Billing | null = sub
    ? {
        status: sub.status,
        periodEnd: sub.current_period_end ? String(sub.current_period_end).slice(0, 10) : null,
        cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
      }
    : null;
  const gifted = profile.data?.premium_gift === true;
  // Shown, never trusted: it only decides whether /admin renders. The
  // column cannot be written by users (see the init migration's grants).
  const isAdmin = profile.data?.is_admin === true;
  return { state, rowIds, prefsRev, billing, gifted, isAdmin };
}

/** The latest Stripe subscription, as Settings shows it. Written by the webhook only. */
export type Billing = {
  status: string;
  /** ISO date Premium renews or, when cancelling, ends. */
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

/* --- writes --------------------------------------------------------------- */

/** Adds cards in one request: all of them, or on any refusal none (P2-11). */
export async function addCards(r: Remote, cards: UserCard[]) {
  const { data, error } = await r.db
    .from("user_cards")
    .insert(
      cards.map((card) => ({
        user_id: r.userId,
        card_id: card.cardId,
        opened_on: card.openedOn,
        anniversary_month: card.anniversaryMonth,
        sort_order: card.sortOrder,
        credit_prefs: card.prefs ?? {},
      })),
    )
    // "*", not "id, prefs_rev": works before the prefs_rev column exists.
    .select("*");
  check(error);
  for (const row of data ?? []) {
    r.rowIds.set(row.card_id, row.id);
    noteRev(r, row.card_id, row);
  }
}

/**
 * Puts back the row of a card removed a moment ago (undo), as it was. Its
 * credit history and notes follow separately (restoreUsage, saveNote), so
 * one of those failing does not undo the card (P2-05).
 */
export async function restoreCard(r: Remote, card: UserCard) {
  const { data, error } = await r.db
    .from("user_cards")
    .insert({
      user_id: r.userId,
      card_id: card.cardId,
      nickname: card.nickname ?? null,
      opened_on: card.openedOn,
      anniversary_month: card.anniversaryMonth,
      anniversary_day: card.anniversaryDay ?? null,
      sort_order: card.sortOrder,
      credit_prefs: card.prefs ?? {},
    })
    .select("*")
    .single();
  check(error);
  r.rowIds.set(card.cardId, data!.id);
  noteRev(r, card.cardId, data);
}

/** Puts back the credit history of a card restoreCard has just returned. */
export async function restoreUsage(r: Remote, cardId: string, usage: CreditUsage) {
  const userCardId = rowId(r, cardId);
  const rows = Object.entries(usage).flatMap(([creditId, row]) =>
    Object.entries(row)
      .filter(([, amount]) => amount > 0)
      .map(([period_key, amount_used]) => ({
        user_id: r.userId,
        user_card_id: userCardId,
        credit_id: creditId,
        period_key,
        amount_used,
      })),
  );
  if (rows.length > 0) check((await r.db.from("credit_usage").insert(rows)).error);
}

export async function removeCard(r: Remote, cardId: string) {
  const id = r.rowIds.get(cardId);
  if (!id) return;
  // credit_usage rows go with it, by foreign key cascade.
  const { error } = await r.db.from("user_cards").delete().eq("id", id);
  check(error);
  r.rowIds.delete(cardId);
  r.prefsRev.delete(cardId);
}

/** Writes sort_order for every card whose position changed. */
export async function saveOrder(r: Remote, before: UserCard[], after: UserCard[]) {
  const was = new Map(before.map((c) => [c.cardId, c.sortOrder]));
  const changed = after.filter((c) => was.get(c.cardId) !== c.sortOrder);
  const results = await Promise.all(
    changed.map((c) =>
      r.db
        .from("user_cards")
        .update({ sort_order: c.sortOrder })
        .eq("id", rowId(r, c.cardId))
        .select("id"),
    ),
  );
  for (const res of results) checkUpdated(res);
}

export async function setAnniversary(
  r: Remote,
  cardId: string,
  openedOn: string,
  month: number,
  /** Null clears the exact day: credits then reset on the 1st. */
  day: number | null,
) {
  checkUpdated(
    await r.db
      .from("user_cards")
      .update({ opened_on: openedOn, anniversary_month: month, anniversary_day: day })
      .eq("id", rowId(r, cardId))
      .select("id"),
  );
}

/**
 * Saves a card's settings, but only over the revision this tab last saw:
 * if another tab or device saved since, nothing is written and StalePrefs
 * is thrown, so the caller can re-read and apply its change again. Before
 * the prefs_rev column exists (no revision known), a plain update as before.
 */
export async function setPrefs(r: Remote, cardId: string, prefs: TrackerPrefs) {
  const id = rowId(r, cardId);
  const known = r.prefsRev.get(cardId);
  if (known === undefined) {
    checkUpdated(await r.db.from("user_cards").update({ credit_prefs: prefs }).eq("id", id).select("id"));
    return;
  }
  const res = await r.db
    .from("user_cards")
    .update({ credit_prefs: prefs })
    .eq("id", id)
    .eq("prefs_rev", known)
    .select("id, prefs_rev");
  check(res.error);
  if (!res.data || res.data.length === 0) throw new StalePrefs();
  noteRev(r, cardId, res.data[0]);
}

/** One card's settings and revision as stored now, after StalePrefs. */
export async function readPrefs(r: Remote, cardId: string): Promise<unknown> {
  const { data, error } = await r.db
    .from("user_cards")
    .select("credit_prefs, prefs_rev")
    .eq("id", rowId(r, cardId))
    .single();
  check(error);
  noteRev(r, cardId, data);
  return data?.credit_prefs ?? {};
}

export async function setNickname(r: Remote, cardId: string, nickname: string | undefined) {
  checkUpdated(
    await r.db
      .from("user_cards")
      .update({ nickname: nickname ?? null })
      .eq("id", rowId(r, cardId))
      .select("id"),
  );
}

/** The card a credit belongs to, among the cards this user holds. */
function cardForCredit(cards: UserCard[], creditId: string) {
  return cards.find((c) =>
    getCard(c.cardId)?.credits.some((credit) => credit.id === creditId),
  );
}

export async function setCreditUsed(
  r: Remote,
  cards: UserCard[],
  creditId: string,
  key: string,
  amount: number,
) {
  const owner = cardForCredit(cards, creditId);
  const userCardId = owner && r.rowIds.get(owner.cardId);
  if (!userCardId) throw new SyncError(NOT_SAVED);

  const { error } =
    amount <= 0
      ? await r.db
          .from("credit_usage")
          .delete()
          .match({ user_card_id: userCardId, credit_id: creditId, period_key: key })
      : await r.db.from("credit_usage").upsert(
          {
            user_id: r.userId,
            user_card_id: userCardId,
            credit_id: creditId,
            period_key: key,
            amount_used: amount,
          },
          { onConflict: "user_card_id,credit_id,period_key" },
        );
  check(error);
}

export async function setPointBalance(r: Remote, program: Program, balance: number) {
  const { error } = await r.db
    .from("point_balances")
    .upsert({ user_id: r.userId, program, balance }, { onConflict: "user_id,program" });
  check(error);
}

export async function setValuation(r: Remote, program: Program, centsPerPoint: number) {
  const { error } = await r.db
    .from("valuations")
    .upsert(
      { user_id: r.userId, program, cents_per_point: centsPerPoint },
      { onConflict: "user_id,program" },
    );
  check(error);
}

/** Stops tracking a program: its balance row goes, its valuation stays. */
export async function deletePointBalance(r: Remote, program: Program) {
  const { error } = await r.db
    .from("point_balances")
    .delete()
    .eq("user_id", r.userId)
    .eq("program", program);
  check(error);
}

/** Back to CreditDash's default. */
export async function deleteValuation(r: Remote, program: Program) {
  const { error } = await r.db
    .from("valuations")
    .delete()
    .eq("user_id", r.userId)
    .eq("program", program);
  check(error);
}

/** Empties the account's data. The account itself stays; see deleteAccount. */
export async function clearAccount(r: Remote) {
  const results = await Promise.all([
    r.db.from("user_cards").delete().eq("user_id", r.userId),
    r.db.from("point_balances").delete().eq("user_id", r.userId),
    r.db.from("valuations").delete().eq("user_id", r.userId),
  ]);
  for (const res of results) check(res.error);
  // Credit notes went with their cards; the general note goes too. Not
  // checked: before the notes migration the table does not exist.
  await r.db.from("notes").delete().eq("user_id", r.userId);
  r.rowIds.clear();
  r.prefsRev.clear();
}

/**
 * Copies a browser wallet into an empty account. Cards beyond the plan's
 * limit are left out rather than failing the whole import, and the caller
 * says so. Valuations are copied only where they differ from the defaults.
 */
export async function importState(r: Remote, local: Persisted, limit: number) {
  const cards = [...local.userCards]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, limit);

  if (cards.length > 0) {
    const { data, error } = await r.db
      .from("user_cards")
      .insert(
        cards.map((c, i) => ({
          user_id: r.userId,
          card_id: c.cardId,
          nickname: c.nickname ?? null,
          opened_on: c.openedOn,
          anniversary_month: c.anniversaryMonth,
          // Only when set, so an import still works before the migration
          // that adds these columns.
          ...(c.anniversaryDay ? { anniversary_day: c.anniversaryDay } : {}),
          ...(c.prefs ? { credit_prefs: c.prefs } : {}),
          sort_order: i,
        })),
      )
      .select("id, card_id");
    check(error);
    for (const row of data ?? []) r.rowIds.set(row.card_id, row.id);
  }

  const usageRows = Object.entries(local.creditUsage).flatMap(([creditId, row]) => {
    const owner = cardForCredit(cards, creditId);
    const userCardId = owner && r.rowIds.get(owner.cardId);
    if (!userCardId) return [];
    return Object.entries(row)
      .filter(([, amount]) => amount > 0)
      .map(([period_key, amount_used]) => ({
        user_id: r.userId,
        user_card_id: userCardId,
        credit_id: creditId,
        period_key,
        amount_used,
      }));
  });

  const valuationRows = local.valuations
    .filter((v) => DEFAULT_CPP[v.program] !== v.centsPerPoint)
    .map((v) => ({ user_id: r.userId, program: v.program, cents_per_point: v.centsPerPoint }));

  const balanceRows = local.pointBalances.map((b) => ({
    user_id: r.userId,
    program: b.program,
    balance: b.balance,
  }));

  const results = await Promise.all([
    usageRows.length ? r.db.from("credit_usage").insert(usageRows) : null,
    balanceRows.length
      ? r.db.from("point_balances").upsert(balanceRows, { onConflict: "user_id,program" })
      : null,
    valuationRows.length
      ? r.db.from("valuations").upsert(valuationRows, { onConflict: "user_id,program" })
      : null,
  ]);
  for (const res of results) if (res) check(res.error);

  return { imported: cards.length, skipped: local.userCards.length - cards.length };
}

/**
 * The same save for a page that may be closing: sent at once, before
 * anything is awaited. False when it could not be sent or was refused (an
 * expired token, say), and the usual way is tried instead.
 */
async function saveNoteNow(r: Remote, key: string, cardId: string | null, body: string): Promise<boolean> {
  const token = r.token();
  if (!token) return false;
  try {
    const res =
      body.trim() === ""
        ? await sendNow(token, `notes?user_id=eq.${r.userId}&note_key=eq.${encodeURIComponent(key)}`, {
            method: "DELETE",
          })
        : await sendNow(token, "notes?on_conflict=user_id%2Cnote_key", {
            method: "POST",
            prefer: "resolution=merge-duplicates",
            body: JSON.stringify({
              user_id: r.userId,
              note_key: key,
              user_card_id: cardId ? rowId(r, cardId) : null,
              body,
            }),
          });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Saves one note, or deletes it when the text is empty. `cardId` is null
 * for the general note. The database refuses a write on Free, which the
 * app never attempts.
 */
export async function saveNote(
  r: Remote,
  cardId: string | null,
  creditId: string | null,
  body: string,
): Promise<void> {
  const key = cardId && creditId ? `${cardId}:${creditId}` : "general";
  if (pageLeaving() && (await saveNoteNow(r, key, cardId, body))) return;
  if (body.trim() === "") {
    const res = await r.db.from("notes").delete().eq("user_id", r.userId).eq("note_key", key);
    check(res.error);
    return;
  }
  const res = await r.db.from("notes").upsert(
    {
      user_id: r.userId,
      note_key: key,
      user_card_id: cardId ? rowId(r, cardId) : null,
      body,
    },
    { onConflict: "user_id,note_key" },
  );
  if (res.error) {
    throw new SyncError(
      res.error.code === "42P01" || res.error.code === "PGRST205"
        ? "Notes are not switched on for accounts yet, so that note was not saved."
        : NOT_SAVED,
    );
  }
}
