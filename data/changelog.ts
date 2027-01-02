/**
 * The updates page (`/updates`, owner, 30 November 2026): what changed on
 * CreditDash, newest first, in plain words for the people using it. Data,
 * no logic.
 *
 * Add an entry, or a line to today's, in the same commit as any change a
 * user would notice: something new, something working differently, a fix
 * to something they could have hit, or something taken away. Leave out
 * work nobody sees; sum it up as one line when it matters ("Faster and more
 * secure behind the scenes"). Changes to one card's details are not listed
 * here: they show on that card in the Wallet (lib/card-changes.ts). Cards
 * joining the catalog are, as one line.
 *
 * Plain English, short sentences, the names the app uses on screen. No
 * dashes, no version numbers: the date is the version.
 */

export type UpdateKind = "new" | "improved" | "fixed" | "removed";

export const UPDATE_KIND_LABELS: Record<UpdateKind, string> = {
  new: "New",
  improved: "Improved",
  fixed: "Fixed",
  removed: "Removed",
};

export type Update = {
  /** ISO date it went live. */
  date: string;
  /** A few words on the update as a whole. */
  title: string;
  items: { kind: UpdateKind; text: string }[];
};

export const UPDATES: Update[] = [
  {
    date: "2027-01-01",
    title: "Credits in the right years",
    items: [
      {
        kind: "fixed",
        text: "Compare no longer lists credits that have ended.",
      },
      {
        kind: "improved",
        text: "When a card gains a new credit, the Tracker can now show it only from the year it began, so earlier years stay as they were.",
      },
      {
        kind: "new",
        text: "A small Happy New Year in the menu, and at the top of the page on phones. It goes away by itself after January 7.",
      },
      {
        kind: "improved",
        text: "The Pricing page now shows what Premium adds: a full wallet, auto-fill and notes, each one working on the page.",
      },
      {
        kind: "improved",
        text: "The Features page is rebuilt: cards that sort themselves by what you are buying, a whole year of credits ticked in one go, auto-fill and notes, and calculators and Compare you can try with any card.",
      },
    ],
  },
  {
    date: "2026-12-27",
    title: "Fixes from a full review",
    items: [
      {
        kind: "fixed",
        text: "Moving around with the Tab key now shows a clear outline on every button, text box and switch, so you can always see where you are.",
      },
      {
        kind: "fixed",
        text: "Opened on no longer accepts a date in the future. If you type one, the Tracker says so and keeps the date you had.",
      },
      {
        kind: "fixed",
        text: "If you are signed out in another tab, CreditDash now says so instead of quietly showing the demo.",
      },
      {
        kind: "fixed",
        text: "A note says Not saved when it could not be saved, and keeps your text. Closing the tab right after typing keeps it too.",
      },
      {
        kind: "fixed",
        text: "Cards can be reordered with the keyboard in Edit wallet: press space on a card, move it with the arrow keys, then press space again.",
      },
      {
        kind: "improved",
        text: "Finding a card forgives typos and knows short names, so saphire and csr both find the Sapphire Reserve.",
      },
      {
        kind: "improved",
        text: "Empty boxes in the Tracker are easier to see, in light and dark.",
      },
      {
        kind: "improved",
        text: "Compare says how it picks the best in each row: by what your points are worth to you.",
      },
      {
        kind: "improved",
        text: "Pressing Back with unsaved changes in Edit wallet asks before throwing them away.",
      },
      {
        kind: "improved",
        text: "Note boxes grow as you write, so a long note shows in full.",
      },
      {
        kind: "improved",
        text: "American spelling everywhere, and dates read like January 1, 2027.",
      },
      {
        kind: "improved",
        text: "On a phone, the demo at the top of the home page is shown close up, so you can read it.",
      },
      {
        kind: "improved",
        text: "A category you choose for a card, like Custom Cash's top one, is now filled in, so you can see it took.",
      },
      {
        kind: "fixed",
        text: "Signing in with an email tells you under the box when the address is missing or incomplete.",
      },
      {
        kind: "fixed",
        text: "Double-clicking Add cards no longer selects text or presses something on the screen behind it.",
      },
      {
        kind: "removed",
        text: "The second black swatch in Customize. It looked the same as the first, now called Default. Credits that used it look the same.",
      },
    ],
  },
  {
    date: "2026-11-30",
    title: "A new look, 32 more cards and clearer credits",
    items: [
      {
        kind: "new",
        text: "This page. Each time CreditDash changes, a short note goes here, and a dot on Settings tells you there is something new.",
      },
      {
        kind: "new",
        text: "A dot on a card in your Wallet means something about that card changed, like a credit's amount or where it counts. Open the card to see what changed, and the dot goes.",
      },
      {
        kind: "new",
        text: "32 more cards, so there are now 61 to choose from, including cards from Chase, Citi, Capital One, Bank of America, Discover and US Bank.",
      },
      {
        kind: "new",
        text: "Search the whole site with Ctrl+K (Cmd+K on a Mac) or the search button: cards, pages and help answers.",
      },
      {
        kind: "new",
        text: "A help center with answers to common questions, like when a credit resets and how auto-fill works.",
      },
      {
        kind: "new",
        text: "Every card has its own page, listed under All cards.",
      },
      {
        kind: "improved",
        text: "Credits now list exactly where they count. The Platinum's $25 entertainment credit, for example, names every service it covers, from Disney+ to YouTube Premium and The Wall Street Journal. A rule that applies to only one of them is marked with an asterisk.",
      },
      {
        kind: "new",
        text: "Undo and redo. After each change a bar offers Undo, and the sidebar has Undo and Redo (at the top of the page on a phone). Ctrl+Z and Ctrl+Y work too. Removing a card can be undone, with its history.",
      },
      {
        kind: "new",
        text: "A help button in the site's header, beside search.",
      },
      {
        kind: "improved",
        text: "Add cards opens as a large window, with every card grouped by bank and listed A to Z.",
      },
      {
        kind: "improved",
        text: "Credit names in the Tracker are larger, so a long list is easier to scan.",
      },
      {
        kind: "improved",
        text: "A card's opened date now sits right under the year tabs, and clearing the date empties the field.",
      },
      {
        kind: "new",
        text: "All cards, first in the Tracker: what you have used and what is left across every card, what resets soon, and each card's progress. Tap a card to see its own.",
      },
      {
        kind: "improved",
        text: "The Tracker's figures have more room and clearer names: Credits used, Credits left, Resetting soon and Points. Big numbers are whole dollars, with the exact amount underneath.",
      },
      {
        kind: "improved",
        text: "Can't find your card? Searching for it now offers to email us, and we add it.",
      },
      {
        kind: "improved",
        text: "A cleaner black and white design across the site.",
      },
      {
        kind: "improved",
        text: "The Tracker has a summary across the top, cards to switch between, and a year view showing every credit month by month.",
      },
      {
        kind: "improved",
        text: "Compare shows up to three cards side by side, with a shorter list to jump between sections.",
      },
      {
        kind: "improved",
        text: "A card's history of changes shows the three newest, with older ones folded away.",
      },
      {
        kind: "improved",
        text: "Signing in with Google now says you are continuing to CreditDash.",
      },
      {
        kind: "improved",
        text: "More secure behind the scenes.",
      },
      {
        kind: "fixed",
        text: "An update folded away on this page stays folded when you come back, and so does More detail in Points or cash?.",
      },
      {
        kind: "fixed",
        text: "Hiding a credit in the Tracker now also stops auto-filling it.",
      },
    ],
  },
];

/** The newest update's date. A browser that has seen it gets no dot. */
export const LATEST_UPDATE = UPDATES[0]?.date ?? "";
