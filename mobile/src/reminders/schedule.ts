import * as Notifications from "expo-notifications";
import { reminderText, type Reminder } from "@/lib/credits/reminders";

/** Marks the reminders this file owns, so a test in flight is never cancelled. */
const PREFIX = "credit-";

/** Shows a reminder even while the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function contentOf(reminder: Reminder): Notifications.NotificationContentInput {
  // The largest amount comes first, and is what a tap opens.
  const [{ cardId, creditId }] = reminder.items;
  return { ...reminderText(reminder), sound: true, data: { cardId, creditId } };
}

export async function isAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Asks iOS. It shows its own question once; after that only the iPhone's Settings can change the answer. */
export async function askPermission(): Promise<boolean> {
  return (await Notifications.requestPermissionsAsync()).granted;
}

let wanted: Reminder[] | null = null;
let working: Promise<void> | null = null;

/**
 * Makes what iOS holds match this list. Runs one at a time; a list that
 * arrives meanwhile replaces any still waiting, so the last one wins.
 */
export function schedule(reminders: Reminder[]): Promise<void> {
  wanted = reminders;
  working ??= (async () => {
    try {
      while (wanted) {
        const next = wanted;
        wanted = null;
        await replaceWith(next);
      }
    } finally {
      working = null;
    }
  })();
  return working;
}

async function replaceWith(reminders: Reminder[]) {
  const ids = new Set(reminders.map((r) => PREFIX + r.at.toISOString()));
  // Old ones go first, to stay under iOS's limit throughout.
  for (const { identifier } of await Notifications.getAllScheduledNotificationsAsync()) {
    if (identifier.startsWith(PREFIX) && !ids.has(identifier)) {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    }
  }
  for (const reminder of reminders) {
    // The same identifier replaces the one already there.
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + reminder.at.toISOString(),
      content: contentOf(reminder),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.at },
    });
  }
}

/** The next real reminder, sent in ten seconds, or a plain one when nothing is due. */
export async function sendTest(next: Reminder | undefined) {
  await Notifications.scheduleNotificationAsync({
    content: next ? contentOf(next) : { title: "Reminders are on", body: "You will hear from CreditDash before a credit resets.", sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 10 },
  });
}
