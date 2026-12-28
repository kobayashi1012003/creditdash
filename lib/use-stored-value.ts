"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * A string remembered in localStorage, read as an external store, like
 * useStoredFlag. For per-browser conveniences only (which card the Tracker
 * last showed); nothing that must survive or follow the account.
 */

/** Which card the Tracker shows. The card drawer's "Open tracker" sets it. */
export const TRACKER_CARD_KEY = "creditdash:tracker-card";

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * `serverValue` is what the server and the first frame assume, before the
 * browser's value can be read. Pass what makes the no-news case draw, so a
 * dot appears after hydration rather than flashing away.
 */
export function useStoredValue(
  key: string,
  serverValue: string | null = null,
): [string | null, (next: string | null) => void] {
  const value = useSyncExternalStore(subscribe, () => read(key), () => serverValue);

  const set = useCallback(
    (next: string | null) => {
      try {
        if (next === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, next);
      } catch {
        // Not remembered, but the choice still applies until reload.
      }
      for (const l of listeners) l();
    },
    [key],
  );

  return [value, set];
}

/**
 * How this browser last arranged the screens: the card the Tracker showed,
 * and what was folded or opened. Set through this hook or useStoredFlag.
 */
const VIEW_KEYS = [TRACKER_CARD_KEY, "creditdash:tracker-year-view", "creditdash:picker-hidden", "creditdash:award-more"];
const VIEW_PREFIXES = ["creditdash:calc-open:", "creditdash:fold:"];

/**
 * Forgets those on sign-out (QA-32), so the next account on this browser
 * starts fresh. Leaves the theme, the wallet and which updates were seen.
 */
export function forgetViewPreferences() {
  try {
    const store = window.localStorage;
    for (const k of Object.keys(store)) {
      if (VIEW_KEYS.includes(k) || VIEW_PREFIXES.some((p) => k.startsWith(p))) store.removeItem(k);
    }
  } catch {
    // Nothing stored, nothing to forget.
  }
  for (const l of listeners) l();
}
