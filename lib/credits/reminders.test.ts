import { test } from "node:test";
import assert from "node:assert/strict";
import { CARDS } from "../../data/cards.seed.ts";
import { LEAD_DAYS, MAX_REMINDERS, planReminders, reminderText, type ReminderCard } from "./reminders.ts";
import { currentPeriodKey, periodWindows } from "./reset.ts";

type Credit = ReminderCard["credits"][number];
const credit = (over: Partial<Credit> = {}): Credit => ({
  id: "uber", name: "Uber Cash", amount: 10, period: "monthly", resetBasis: "calendar", ...over,
});
const card = (credits: Credit[], over: Partial<ReminderCard> = {}): ReminderCard => ({
  id: "gold", name: "Amex Gold", anniversaryMonth: 11, credits, ...over,
});
const plan = (cards: ReminderCard[], now: Date, usage = {}, more = {}) => planReminders({ cards, usage, now, ...more });
const when = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;

const DEC27 = new Date(2026, 11, 27, 17);

test("a monthly credit: three days before it resets, at ten in the morning", () => {
  const r = plan([card([credit()])], DEC27);
  assert.deepEqual(r.slice(0, 3).map((x) => when(x.at)), ["2026-12-29 10:00", "2027-1-29 10:00", "2027-2-26 10:00"]);
  assert.deepEqual(reminderText(r[0]), { title: "$10 of Uber Cash left", body: "Amex Gold. It resets in 3 days." });
});

test("the time of day can be changed", () => {
  assert.equal(when(plan([card([credit()])], DEC27, {}, { hour: 18, minute: 30 })[0].at), "2026-12-29 18:30");
});

test("nothing for a period used in full, and only the rest of one part used", () => {
  const full = plan([card([credit()])], DEC27, { uber: { "2026-12": 10 } });
  assert.equal(when(full[0].at), "2027-1-29 10:00");
  const part = plan([card([credit({ amount: 12.95 })])], DEC27, { uber: { "2026-12": 5.1 } });
  assert.equal(reminderText(part[0]).title, "$7.85 of Uber Cash left");
});

test("never one in the past, even by a minute", () => {
  const at = (h: number, m: number) => when(plan([card([credit()])], new Date(2026, 11, 29, h, m))[0].at);
  assert.equal(at(9, 59), "2026-12-29 10:00");
  assert.equal(at(10, 0), "2027-1-29 10:00");
});

test("a yearly credit: a month before and a week before", () => {
  const r = plan([card([credit({ period: "annual", amount: 300 })])], new Date(2026, 5, 1));
  assert.deepEqual(r.map((x) => [when(x.at), x.items[0].days]), [["2026-12-2 10:00", 30], ["2026-12-25 10:00", 7]]);
});

test("an anniversary credit follows the card's own day, short months included", () => {
  const c = card([credit({ period: "annual", resetBasis: "anniversary" })], { anniversaryMonth: 2, anniversaryDay: 29 });
  assert.deepEqual(plan([c], new Date(2027, 0, 1)).map((x) => when(x.at)), ["2027-1-29 10:00", "2027-2-21 10:00"]);
  assert.equal(when(plan([c], new Date(2028, 1, 1))[0].at), "2028-2-22 10:00");
});

test("a limited-time credit says it ends, counts to its last day, and stops there", () => {
  const r = plan([card([credit({ endsOn: "2027-01-15" })])], DEC27);
  assert.deepEqual(r.map((x) => when(x.at)), ["2026-12-29 10:00", "2027-1-13 10:00"]);
  assert.equal(reminderText(r[1]).body, "Amex Gold. It ends for good in 3 days.");
});

test("a credit that must be unlocked by spending is never reminded", () => {
  assert.deepEqual(plan([card([credit({ spendToUnlock: 75000 })])], DEC27), []);
});

test("everything due on a day is one reminder, largest first", () => {
  const cards = [
    card([credit(), credit({ id: "dining", name: "Dining credit" }), credit({ id: "dunkin", name: "Dunkin'", amount: 7 })]),
    card([credit({ id: "uber-p", amount: 15 })], { id: "platinum", name: "Amex Platinum" }),
  ];
  const r = plan(cards, DEC27);
  assert.equal(r[0].items.length, 4);
  assert.equal(r[0].items[0].cardId, "platinum");
  assert.deepEqual(reminderText(r[0]), {
    title: "$42 left on 4 credits",
    body: "They reset in 3 days: Uber Cash, Dining credit and 1 more.",
  });
});

test("one day with different countdowns says soon", () => {
  // On 24 September a quarter has 7 days left, and a card year ending 24 October has 30.
  const cards = [
    card([credit({ period: "quarterly" })]),
    card([credit({ id: "t", name: "Travel", period: "annual", resetBasis: "anniversary", amount: 300 })], { id: "x", anniversaryMonth: 10, anniversaryDay: 24 }),
  ];
  const r = plan(cards, new Date(2026, 8, 1)).find((x) => x.items.length === 2)!;
  assert.equal(when(r.at), "2026-9-24 10:00");
  assert.deepEqual(r.items.map((i) => i.days), [30, 7]);
  assert.match(reminderText(r).body, /^They reset soon: /);
});

test("the ten o'clock reminder stays at ten across a clock change", () => {
  for (const now of [new Date(2026, 9, 20), new Date(2027, 2, 5)]) {
    for (const r of plan([card([credit()])], now)) assert.equal(r.at.getHours(), 10);
  }
});

test("the whole catalog fits iOS's limit, in order, and each reminder matches the reset rules", () => {
  const now = new Date(2026, 11, 27, 17);
  const cards = CARDS.map((c) => ({ id: c.id, name: c.name, anniversaryMonth: 6, anniversaryDay: 15, credits: c.credits }));
  const r = plan(cards, now);
  assert.ok(r.length > 12 && r.length <= MAX_REMINDERS, `${r.length} planned`);
  assert.deepEqual(plan(cards, now, {}, { limit: 5 }).length, 5);
  for (const [i, reminder] of r.entries()) {
    if (i > 0) assert.ok(reminder.at > r[i - 1].at);
    for (const item of reminder.items) {
      const c = CARDS.find((x) => x.id === item.cardId)!.credits.find((x) => x.id === item.creditId)!;
      assert.ok(LEAD_DAYS[c.period].includes(item.days));
      assert.ok(!c.spendToUnlock);
      const o = { period: c.period, resetBasis: c.resetBasis, anniversaryMonth: 6, anniversaryDay: 15, on: reminder.at };
      const open = periodWindows(o).find((w) => w.key === currentPeriodKey(o))!;
      const resets = new Date(reminder.at.getFullYear(), reminder.at.getMonth(), reminder.at.getDate() + item.days);
      if (!item.ends) assert.equal(when(open.end), when(resets), `${c.id} at ${when(reminder.at)}`);
    }
  }
});
