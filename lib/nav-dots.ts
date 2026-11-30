"use client";

import { useCallback } from "react";
import { LATEST_UPDATE } from "@/data/changelog";
import { useWallet } from "@/lib/data";
import { cardNews } from "@/lib/card-news";
import { useStoredValue } from "@/lib/use-stored-value";

/**
 * The newest update this browser has seen on `/updates`. Per browser, not
 * per account: the updates page is the same for everyone, and a dot coming
 * back on a new device does no harm.
 */
export const UPDATES_SEEN_KEY = "creditdash:updates-seen";

/** True when `/updates` has something this browser has not seen. */
export function useUpdatesUnseen(): boolean {
  const [seen] = useStoredValue(UPDATES_SEEN_KEY, LATEST_UPDATE);
  return LATEST_UPDATE !== "" && (seen === null || seen < LATEST_UPDATE);
}

export function useMarkUpdatesSeen(): () => void {
  const [, set] = useStoredValue(UPDATES_SEEN_KEY, LATEST_UPDATE);
  return useCallback(() => set(LATEST_UPDATE), [set]);
}

/**
 * Navigation items carrying a dot: Settings while an update is unseen (the
 * updates page lives there), the Wallet while any card in it has changes
 * its holder has not opened.
 */
export function useNavDots(): ReadonlySet<string> {
  const updates = useUpdatesUnseen();
  const wallet = useWallet();
  const dots = new Set<string>();
  if (updates) dots.add("/settings");
  if (wallet.some((e) => cardNews(e.card, e.userCard).length > 0)) dots.add("/wallet");
  return dots;
}
