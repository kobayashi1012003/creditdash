"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  emptyState,
  parseStored,
  SCHEMA_VERSION,
  seededState,
  STORAGE_KEY,
  type Persisted,
} from "@/lib/data/schema";
import { hasSessionCookie, sessionUserId, supabase } from "@/lib/data/supabase";
import { FIRST_CARD_KEY } from "@/lib/data/first-card";
import { loadAccount, SyncError, type Billing, type Remote } from "@/lib/data/remote";
import { createQueue, refreshStillValid, shouldRefresh } from "@/lib/data/sync";

/** An unreadable local wallet, kept rather than seeded over (see readLocal). */
const BACKUP_KEY = `${STORAGE_KEY}:backup`;

/**
 * The backing for lib/data, in one of two modes:
 *
 * - **local**: signed out. Browser storage, read synchronously on the first
 *   frame, exactly as before accounts existed. The demo user lives here.
 * - **account**: signed in. The account is read from Supabase once, held in
 *   the same cache, and every write updates the cache first and the
 *   database second. A refused write rolls the cache back and raises a
 *   notice, so the screen never claims something the database does not hold.
 *
 * Nothing outside lib/data imports this. Pages see the same snapshot shape
 * in both modes and cannot tell which they are in, except through
 * useAccount().
 */

type Listener = () => void;

const listeners = new Set<Listener>();

/**
 * Cached so getSnapshot can return a stable reference. useSyncExternalStore
 * compares snapshots by identity and would loop forever if this rebuilt the
 * state on every call.
 */
let cache: Persisted | null = null;

/** Set once the state has actually been read, so the UI can show a skeleton. */
let loaded = false;

let started = false;
let mode: "local" | "account" = "local";

export type Account = {
  userId: string;
  email: string | null;
  /** First name from the identity provider (Google gives one; the email
   *  link does not). */
  name: string | null;
  billing: Billing | null;
  /** Premium given by the owner, not bought; nothing in Stripe to manage. */
  gifted: boolean;
  /** `profiles.is_admin`. Opens /admin; grants nothing in the database. */
  isAdmin: boolean;
};
let account: Account | null = null;
let remote: Remote | null = null;

/**
 * Something the shell must tell the user. "unsaved": this browser refuses
 * to store anything, so nothing survives a reload. "sync": the account
 * refused or never received a change. Both are inline notices, never a
 * pop-up.
 */
export type Notice = { kind: "unsaved" | "sync" | "signed-out"; message: string };
let notice: Notice | null = null;

/** A session that ended without this tab asking (P2-06). */
const SIGNED_OUT: Notice = {
  kind: "signed-out",
  message:
    "You have been signed out. This is the demo wallet, saved in this browser only. Sign in to see your cards.",
};

/** Set while this tab's own Sign out runs, so it is not mistaken for P2-06. */
let signingOut = false;
/** What lib/data clears when the session ends elsewhere (undo, session flags). */
let onSignedOutElsewhere: (() => void) | null = null;

/** lib/data passes what to clear, so this module need not import history.ts. */
export function whenSignedOutElsewhere(fn: () => void) {
  onSignedOutElsewhere = fn;
}

/** Called by signOut() before it signs out, so no "signed out" notice shows. */
export function expectSignOut() {
  signingOut = true;
}

const UNSAVED: Notice = {
  kind: "unsaved",
  message:
    "This browser is not saving your changes. They will be lost when you close or reload the page. Private browsing or blocked site data usually causes this; allow site data for CreditDash and reload to fix it.",
};

function emit() {
  rememberFirstCard();
  rememberAccount();
  for (const l of listeners) l();
}

/* --- the account copy ------------------------------------------------------ */

/**
 * The signed-in wallet as last loaded, kept in this browser so the next
 * visit draws it at once instead of a skeleton while the account loads
 * (owner, 16 November 2026: the Wallet showed its first card, then waited).
 * Shown read-only until the account answers; a change made in that moment
 * waits for it (see mutate). Keyed by the user id in the session cookie, so
 * it is never shown to anyone else, and removed on sign-out.
 *
 * Kept small for a shared device (security audit SEC-13, 28 November 2026):
 * the copy holds no email address and no note text, and one older than
 * ACCOUNT_COPY_DAYS is ignored and removed, so a browser closed without
 * signing out does not keep them.
 */
const ACCOUNT_COPY_KEY = "creditdash:account-copy";
const ACCOUNT_COPY_DAYS = 30;
type AccountCopy = { userId: string; savedAt: number; account: Account; state: Persisted };

let copySaved: Persisted | null = null;
function rememberAccount() {
  if (mode !== "account" || !remote || !account || !cache || cache === copySaved) return;
  copySaved = cache;
  try {
    const copy: AccountCopy = {
      userId: account.userId,
      savedAt: Date.now(),
      account: { ...account, email: null },
      state: { ...cache, notes: { general: "", credits: {} } },
    };
    window.localStorage.setItem(ACCOUNT_COPY_KEY, JSON.stringify(copy));
  } catch {
    // Only a head start. Without it the next visit waits for the account.
  }
}

function readAccountCopy(userId: string): AccountCopy | null {
  try {
    const copy = JSON.parse(window.localStorage.getItem(ACCOUNT_COPY_KEY) ?? "null") as AccountCopy | null;
    if (!copy || copy.userId !== userId || typeof copy.account !== "object") return null;
    const age = Date.now() - (typeof copy.savedAt === "number" ? copy.savedAt : 0);
    if (!(age >= 0 && age < ACCOUNT_COPY_DAYS * 86_400_000)) {
      forgetAccountCopy();
      return null;
    }
    const state = parseStored(JSON.stringify(copy.state));
    return state ? { userId, savedAt: copy.savedAt, account: copy.account, state } : null;
  } catch {
    return null;
  }
}

function forgetAccountCopy() {
  copySaved = null;
  try {
    window.localStorage.removeItem(ACCOUNT_COPY_KEY);
  } catch {
    // Nothing stored, or storage blocked: nothing to remove.
  }
}

/** Resolves once the account has been read, or found unreachable. */
let accountLoad: Promise<void> | null = null;

/* Keeping a signed-in tab current (lib/data/sync.ts has the rules). */
/** When the account was last read in full, in ms. */
let lastLoad = 0;
/** Changes made in account mode, counted so a read that overlaps one is dropped. */
let changes = 0;
/** Saves sent to the account and not yet answered. */
let saving = 0;
/** Another tab of this account saved since this one last read. */
let stale = false;
let refreshing: Promise<void> | null = null;
/** Tells this account's other tabs that a save landed. */
let channel: BroadcastChannel | null = null;
/** The session's access token as last issued, for a save sent while closing. */
let accessToken: string | null = null;
/** Account saves, sent one at a time in the order they were made (P2-02). */
const enqueueSave = createQueue();

/**
 * Keeps the pre-start script's hint current, so the next page load can show
 * this wallet's first card before the app has started (see first-card.ts).
 * Cheap, and only written when it changes.
 */
let firstCard: string | null = null;
function rememberFirstCard() {
  if (!cache) return;
  const first =
    [...cache.userCards].sort((a, b) => a.sortOrder - b.sortOrder)[0]?.cardId ?? "";
  if (first === firstCard) return;
  firstCard = first;
  try {
    window.localStorage.setItem(FIRST_CARD_KEY, first);
  } catch {
    // Only a hint. Without it the next load shows a plain skeleton.
  }
}

/* --- local mode ----------------------------------------------------------- */

/** Reads browser storage. Used directly in local mode and for the import. */
export function readLocal(): Persisted {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const stored = parseStored(raw);
    if (stored) {
      // parseStored may have migrated an older payload. Write the result
      // back, or every future load would migrate the same stale data again
      // and the stored version would never move forward.
      if (!raw?.includes(`"version":${SCHEMA_VERSION}`)) persist(stored);
      return stored;
    }
    // First visit, or storage held something unusable. Seed rather than
    // show an empty shell. Something unusable may be a real wallet written
    // by a newer build (a rollback, or an installed app on an old bundle),
    // so keep the original under a backup key before seeding over it, and
    // never replace an earlier backup.
    if (raw && window.localStorage.getItem(BACKUP_KEY) === null) {
      window.localStorage.setItem(BACKUP_KEY, raw);
    }
    const seeded = seededState();
    persist(seeded);
    return seeded;
  } catch {
    // Private mode, blocked site data, or a quota error. The app still works
    // for this session; it just will not be remembered.
    notice = UNSAVED;
    return seededState();
  }
}

function persist(state: Persisted) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // A later write succeeding means the problem has cleared, for example
    // after space was freed.
    if (notice?.kind === "unsaved") notice = null;
  } catch {
    // Losing a save is better than crashing on it, but it is not silent:
    // the shell reads the notice and tells the user.
    notice = UNSAVED;
  }
}

function enterLocal() {
  // Signed out, or a session that no longer holds: the account's copy goes.
  forgetAccountCopy();
  mode = "local";
  account = null;
  remote = null;
  offer = null;
  cache = readLocal();
  loaded = true;
  rememberFirstCard();
}

/* --- account mode --------------------------------------------------------- */

/**
 * The first-sign-in offer to bring this browser's wallet into an empty
 * account. Worked out once per load, so its snapshot is stable. Declining
 * is remembered per account, in this browser.
 */
export type ImportOffer = { cards: number };
let offer: ImportOffer | null = null;

const DECLINED_PREFIX = "creditdash:import-declined:";
const declinedKey = (userId: string) => `${DECLINED_PREFIX}${userId}`;

/** Forgets, on sign-out, which accounts declined the import: each key names a user id (QA-32). */
export function forgetDeclinedImports() {
  try {
    for (const k of Object.keys(window.localStorage)) {
      if (k.startsWith(DECLINED_PREFIX)) window.localStorage.removeItem(k);
    }
  } catch {
    // Nothing stored, nothing to forget.
  }
}

function computeOffer(userId: string, state: Persisted): ImportOffer | null {
  if (state.userCards.length > 0) return null;
  try {
    if (window.localStorage.getItem(declinedKey(userId))) return null;
    // Only a wallet someone has actually stored here. A browser that never
    // ran the demo would otherwise be offered the seed it just generated.
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const local = parseStored(raw);
    return local && local.userCards.length > 0 ? { cards: local.userCards.length } : null;
  } catch {
    return null;
  }
}

export function getOffer() {
  return offer;
}

/** Hides the offer, for good when `remember` is set. */
export function closeOffer(remember: boolean) {
  if (remember && account) {
    try {
      window.localStorage.setItem(declinedKey(account.userId), "1");
    } catch {
      // Not remembered; it will be offered again next time, which is harmless.
    }
  }
  offer = null;
  emit();
}

/** The browser's stored wallet, or null if there is none to import. */
export function storedLocal(): Persisted | null {
  try {
    return parseStored(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** The first name a provider put in the user's metadata, if any. */
function firstName(meta: Record<string, unknown> | undefined): string | null {
  const full = [meta?.given_name, meta?.full_name, meta?.name].find(
    (v): v is string => typeof v === "string" && v.trim() !== "",
  );
  return full ? full.trim().split(/\s+/)[0] : null;
}

async function enterAccount(db: SupabaseClient) {
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    // A cookie that no longer holds a valid session: carry on signed out.
    enterLocal();
    emit();
    return;
  }

  try {
    const { state, rowIds, prefsRev, billing, gifted, isAdmin } = await loadAccount(db, user.id);
    mode = "account";
    account = {
      userId: user.id,
      email: user.email ?? null,
      name: firstName(user.user_metadata),
      billing,
      gifted,
      isAdmin,
    };
    accessToken = data.session?.access_token ?? null;
    remote = { db, userId: user.id, rowIds, prefsRev, token: () => accessToken };
    cache = state;
    offer = computeOffer(user.id, state);
    lastLoad = Date.now();
    stale = false;
  } catch {
    // A re-read (after Checkout, the billing portal or an import) of an
    // account that is already on screen: keep it, keep saving to it, and
    // only say the refresh failed (P2-03). The copy-or-empty path below is
    // for the first load only.
    if (remote && remote.userId === user.id && mode === "account" && account) {
      notice = {
        kind: "sync",
        message:
          "Your account could not be refreshed just now. What you see may be a little out of date.",
      };
      emit();
      return;
    }
    // Signed in but unreachable. Showing the browser's demo wallet here would
    // look like the account had been replaced, so show this account's saved
    // copy if there is one, else an empty wallet, and say why. Nothing is
    // written in this state.
    const copy = readAccountCopy(user.id);
    if (copy) {
      mode = "account";
      account = copy.account;
      remote = null;
      cache = copy.state;
      notice = {
        kind: "sync",
        message:
          "Your account could not be reached, so this is the copy saved on this device and changes are paused. Check your connection and reload the page.",
      };
      loaded = true;
      emit();
      return;
    }
    mode = "account";
    account = {
      userId: user.id,
      email: user.email ?? null,
      name: firstName(user.user_metadata),
      billing: null,
      gifted: false,
      isAdmin: false,
    };
    remote = null;
    cache = emptyState();
    notice = {
      kind: "sync",
      message:
        "Your account could not be loaded. Check your connection and reload the page. Nothing has been changed.",
    };
  }
  loaded = true;
  emit();
}

/**
 * Decides the mode the first time anything asks for state. Signed-out
 * visitors resolve synchronously and never download the Supabase client; a
 * session cookie means loading it and reading the account, and the skeleton
 * shows until that lands.
 */
function start() {
  if (started) return;
  started = true;

  if (!hasSessionCookie()) {
    enterLocal();
    return;
  }

  // This account's wallet as last seen here, drawn now; the account read
  // below replaces it. Until then there is no `remote`, so nothing writes.
  const userId = sessionUserId();
  const copy = userId ? readAccountCopy(userId) : null;
  if (copy) {
    mode = "account";
    account = copy.account;
    cache = copy.state;
    loaded = true;
  }

  accountLoad = supabase().then(async (db) => {
    if (!db) {
      enterLocal();
      emit();
      return;
    }
    // Signing out in another tab, or a session that cannot be refreshed,
    // should not leave this tab writing to an account it no longer holds,
    // nor quietly showing the demo as if it were the account (P2-06): clear
    // the undo history (its steps belong to the account) and session flags,
    // and say what happened. Not for this tab's own Sign out.
    db.auth.onAuthStateChange((event, session) => {
      accessToken = session?.access_token ?? null;
      if (event === "SIGNED_OUT" && mode === "account") {
        const expected = signingOut;
        if (!expected) onSignedOutElsewhere?.();
        enterLocal();
        if (!expected) notice = SIGNED_OUT;
        emit();
      }
    });
    await enterAccount(db);
    watchForReturn();
  });
}

/* --- keeping a signed-in tab current ----------------------------------- */

/**
 * Reads the account again and shows it, when the rules in sync.ts allow:
 * signed in with the account loaded, nothing saving, and either 30 seconds
 * since the last read or another tab having saved. A read that overlaps a
 * change, or fails, changes nothing and says nothing: the next return to
 * the tab tries again.
 */
function refresh(): Promise<void> {
  if (refreshing) return refreshing;
  const r = remote;
  const go = shouldRefresh({
    connected: mode === "account" && r !== null,
    running: false,
    saving,
    lastLoad,
    now: Date.now(),
    stale,
  });
  if (!go || !r) return Promise.resolve();
  const changesAtStart = changes;
  refreshing = (async () => {
    try {
      const read = await loadAccount(r.db, r.userId);
      // Signed out, or reloaded some other way, while this was reading.
      if (remote !== r || mode !== "account" || !account) return;
      if (!refreshStillValid(changesAtStart, changes, saving)) return;
      lastLoad = Date.now();
      stale = false;
      cache = read.state;
      remote = { ...r, rowIds: read.rowIds, prefsRev: read.prefsRev };
      account = { ...account, billing: read.billing, gifted: read.gifted, isAdmin: read.isAdmin };
      emit();
    } catch {
      // Keep what is on screen; nothing here is worth interrupting for.
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

function onReturn() {
  if (document.visibilityState === "visible") void refresh();
}

let watching = false;
/** Once per page: re-read on coming back to the tab, and hear other tabs' saves. */
function watchForReturn() {
  if (watching) return;
  watching = true;
  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("focus", onReturn);
  if (typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel("creditdash");
  channel.onmessage = (e: MessageEvent<{ saved?: string }>) => {
    if (mode !== "account" || !account || e.data?.saved !== account.userId) return;
    stale = true;
    onReturn();
  };
}

/**
 * The account as it is now: waits for a refresh that is running, or starts
 * one if the rules allow. For work that decides what to write from the state
 * (auto-fill, carry-over), so a tab left open does not decide from old data.
 */
export function refreshed(): Promise<void> {
  return refreshing ?? refresh();
}

/* --- the store interface -------------------------------------------------- */

/**
 * Another tab writing the same key should move this one too, but only while
 * this tab is reading browser storage. One listener for the whole store,
 * added with the first subscriber and removed with the last, so a change
 * is read and announced once, not once per hook on the page.
 */
function onStorage(e: StorageEvent) {
  if (e.key === STORAGE_KEY && mode === "local") {
    cache = readLocal();
    emit();
  }
}

export function subscribe(listener: Listener) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/**
 * The server has no storage and no session, so it renders the loading
 * state. A stable frozen object keeps the snapshot identity constant.
 */
const SERVER_SNAPSHOT = Object.freeze(emptyState());

export function getSnapshot(): Persisted {
  start();
  return cache ?? SERVER_SNAPSHOT;
}

export function getServerSnapshot(): Persisted {
  return SERVER_SNAPSHOT;
}

export function isLoaded() {
  start();
  return loaded;
}

export function getNotice() {
  return notice;
}

export function getAccount() {
  start();
  return account;
}

/**
 * Apply a change. The cache moves first so the screen answers at once. In
 * account mode `save` then writes it to Supabase; if that throws, the cache
 * goes back to where it was, unless another change has landed since, in
 * which case the next load reconciles it.
 *
 * Resolves to whether the change is saved (or there was nothing to change),
 * for a caller that reports on its own save, like the note box.
 */
export async function mutate(
  fn: (current: Persisted) => Persisted,
  save?: (r: Remote, before: Persisted, after: Persisted) => Promise<void>,
): Promise<boolean> {
  start();
  // Showing the saved copy while the account loads: wait for the real
  // account, then apply the change to that.
  if (mode === "account" && !remote && accountLoad) await accountLoad;
  // Still reading the account: there is nothing yet to change.
  const before = cache;
  if (!before) return false;
  const after = fn(before);
  if (after === before) return true;

  if (mode === "local") {
    cache = after;
    persist(after);
    emit();
    return notice?.kind !== "unsaved";
  }

  if (!remote) return false; // account unreachable: say so, change nothing
  changes += 1;
  cache = after;
  emit();
  saving += 1;
  const r = remote;
  let held = true;
  try {
    if (save) await enqueueSave(() => save(r, before, after));
    if (notice?.kind === "sync") notice = null;
    if (account) channel?.postMessage({ saved: account.userId });
  } catch (e) {
    held = false;
    if (cache === after) cache = before;
    notice = {
      kind: "sync",
      message:
        e instanceof SyncError
          ? e.message
          : "That change did not save to your account. Check your connection and try again.",
    };
  } finally {
    saving -= 1;
  }
  emit();
  return held;
}

/**
 * Waits until the state is the account's own, not this browser's saved
 * copy of it. For work that reads the state to decide what to write
 * (auto-fill), which must not decide from an old copy.
 */
export async function settled(): Promise<void> {
  start();
  if (accountLoad) await accountLoad;
}

/**
 * Puts a change on screen without saving it, for a save that has just
 * learned what the database holds (a card's settings re-read after a stale
 * write). Calling mutate from inside a save would wait behind that save in
 * the queue for ever. Counts as a change, so a refresh reading at the same
 * moment does not replace it.
 */
export function showSaved(fn: (current: Persisted) => Persisted) {
  if (mode !== "account" || !cache) return;
  changes += 1;
  cache = fn(cache);
  emit();
}

/** Tells the user about a change that saved only in part. Cleared by the next save that holds. */
export function raiseSyncNotice(message: string) {
  notice = { kind: "sync", message };
  emit();
}

/** The account connection, for writes that are not a simple state change. */
export function getRemote() {
  return mode === "account" ? remote : null;
}

/** Re-reads the account, after a bulk write changes many rows at once. */
export async function reloadAccount() {
  const db = await supabase();
  if (db) await enterAccount(db);
}

/** Back to browser storage after signing out. */
export function switchToLocal() {
  signingOut = false;
  if (notice?.kind === "signed-out") notice = null;
  enterLocal();
  emit();
}
