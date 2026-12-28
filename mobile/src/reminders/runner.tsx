import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useRootNavigationState, useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useCreditUsage, useReminderSettings, useWallet } from "~/store";
import { remindersFor } from "./plan";
import { isAllowed, schedule } from "./schedule";

/** Long enough that a slide across the boxes plans once, not twelve times. */
const SETTLE_MS = 800;

/**
 * Keeps iOS's reminders in step with the wallet: planned again after any
 * change, and on each return to the app, which also covers a new day and a
 * new time zone. Opens the right credit when one is tapped. Draws nothing.
 */
export function ReminderRunner() {
  const wallet = useWallet();
  const usage = useCreditUsage();
  const settings = useReminderSettings();
  const router = useRouter();
  const [returns, setReturns] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && setReturns((n) => n + 1));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const on = settings.on === true && (await isAllowed());
        await schedule(on ? remindersFor(wallet, usage, settings, new Date()) : []);
      } catch (error) {
        // Planned again on the next change or return to the app.
        console.warn("Reminders were not scheduled", error);
      }
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [wallet, usage, settings, returns]);

  // A tap can be what opened the app, before there is anywhere to go.
  const ready = Boolean(useRootNavigationState()?.key);
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!tapped || !ready) return;
    const { cardId, creditId } = tapped.notification.request.content.data ?? {};
    // Cleared so the same tap does not open the Tracker again next time.
    Notifications.clearLastNotificationResponse();
    if (typeof cardId !== "string") return;
    router.navigate({
      pathname: "/tracker",
      params: { card: cardId, credit: typeof creditId === "string" ? creditId : "", at: String(Date.now()) },
    });
  }, [tapped, ready, router]);

  return null;
}
