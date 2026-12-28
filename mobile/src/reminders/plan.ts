import { liveCredits } from "@/lib/credits";
import { planReminders, type Reminder } from "@/lib/credits/reminders";
import type { CreditUsage } from "@/lib/data/schema";
import { arrangeCredits } from "@/lib/tracker-prefs";
import type { WalletEntry } from "~/store";
import type { ReminderSettings } from "./settings";

/** The reminders this wallet and these settings call for, soonest first. */
export function remindersFor(wallet: WalletEntry[], usage: CreditUsage, settings: ReminderSettings, now: Date): Reminder[] {
  return planReminders({
    cards: wallet
      .filter(({ card }) => !settings.muted.includes(card.id))
      .map(({ card, userCard }) => ({
        id: card.id,
        name: userCard.nickname ?? card.name,
        anniversaryMonth: userCard.anniversaryMonth,
        anniversaryDay: userCard.anniversaryDay,
        // Hidden credits, and ones that fill themselves in, need no reminder.
        credits: arrangeCredits(liveCredits(card.credits, now), userCard.prefs).shown.filter(
          (c) => !userCard.prefs?.autofill?.[c.id],
        ),
      })),
    usage,
    now,
    hour: settings.hour,
    minute: settings.minute,
  });
}
