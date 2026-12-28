/**
 * The wallet, kept on this phone only. The one module that touches storage.
 * It holds the website's own saved shape (lib/data/schema.ts), so signing in
 * can join it to an account later without converting anything.
 *
 * Reads and writes are synchronous: the first frame already has the cards,
 * so nothing flashes empty and then fills in.
 */
import { useMemo, useSyncExternalStore } from "react";
import Storage from "expo-sqlite/kv-store";
import { getCard } from "@/data/cards.seed";
import type { Card, UserCard } from "@/data/types";
import { parseStored, seededState, STORAGE_KEY, type CreditUsage, type Persisted } from "@/lib/data/schema";
import { cardLimit } from "@/lib/plan";
import type { Valuations } from "@/lib/calculators/engine";
import { mergeValuations } from "@/lib/valuations";
import { cleanSettings, type ReminderSettings } from "~/reminders/settings";
import * as changes from "./changes";

/** Where something unreadable is kept, so a bad read never costs a wallet. */
const BACKUP_KEY = `${STORAGE_KEY}:backup`;

export type WalletEntry = { card: Card; userCard: UserCard };

/** Reminder choices belong to this phone, not to the wallet, so they are kept apart from it. */
const REMINDERS_KEY = "creditdash:reminders";

let unsaved = false;
let state = read();
let reminders = readReminders();
const listeners = new Set<() => void>();

function read(): Persisted {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    const stored = parseStored(raw);
    if (stored) return stored;
    if (raw && Storage.getItemSync(BACKUP_KEY) === null) Storage.setItemSync(BACKUP_KEY, raw);
  } catch {
    unsaved = true;
  }
  return seededState();
}

function readReminders(): ReminderSettings {
  try {
    return cleanSettings(Storage.getItemSync(REMINDERS_KEY));
  } catch {
    return cleanSettings(null);
  }
}

export function useReminderSettings(): ReminderSettings {
  return useSyncExternalStore(subscribe, () => reminders);
}

export function setReminderSettings(change: Partial<ReminderSettings>) {
  reminders = { ...reminders, ...change };
  try {
    Storage.setItemSync(REMINDERS_KEY, JSON.stringify(reminders));
    unsaved = false;
  } catch {
    unsaved = true;
  }
  listeners.forEach((l) => l());
}

/** Makes a change and saves it. False when there was nothing to change. */
function apply(change: (current: Persisted) => Persisted): boolean {
  const next = change(state);
  if (next === state) return false;
  state = next;
  try {
    Storage.setItemSync(STORAGE_KEY, JSON.stringify(next));
    unsaved = false;
  } catch {
    // Kept on screen for now, and said so: useUnsaved drives the notice.
    unsaved = true;
  }
  listeners.forEach((l) => l());
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useSaved(): Persisted {
  return useSyncExternalStore(subscribe, () => state);
}

/** True when the last read or save failed. */
export function useUnsaved(): boolean {
  return useSyncExternalStore(subscribe, () => unsaved);
}

/** The cards in the wallet, in order. */
export function useWallet(): WalletEntry[] {
  const { userCards, profile } = useSaved();
  return useMemo(
    () =>
      [...userCards]
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, cardLimit(profile.plan))
        .flatMap((userCard) => {
          const card = getCard(userCard.cardId);
          return card ? [{ card, userCard }] : [];
        }),
    [userCards, profile.plan],
  );
}

export function useCreditUsage(): CreditUsage {
  return useSaved().creditUsage;
}

/** What a point is worth: the user's own values over CreditDash's defaults. */
export function useValuations(): Valuations {
  const { valuations } = useSaved();
  return useMemo(() => mergeValuations(valuations), [valuations]);
}

export function addCards(cardIds: string[]) {
  apply((s) => changes.addCards(s, cardIds, new Date()));
}

export function setOrder(cardIds: string[]) {
  apply((s) => changes.setOrder(s, cardIds));
}

export function setUsed(creditId: string, key: string, amount: number): boolean {
  return apply((s) => changes.setUsed(s, creditId, key, amount));
}

export function setOpened(cardId: string, date: string) {
  apply((s) => changes.setOpened(s, cardId, date, new Date()));
}

export function removeCards(cardIds: string[]) {
  apply((s) => changes.removeCards(s, cardIds));
}
