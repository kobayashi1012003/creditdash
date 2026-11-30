import { CARDS } from "@/data/cards.seed";
import { FREE_CARD_LIMIT, PREMIUM_PRICE_MONTHLY, PREMIUM_PRICE_YEARLY, cardCount } from "@/lib/plan";

/**
 * The help centre: every question the FAQ page answers and the search box
 * finds (owner, 28 November 2026). Plain data, so the server page renders
 * it, the FAQPage JSON-LD repeats it word for word (Google requires that),
 * and the search index reads it.
 *
 * Every answer must stay true to what the app does. Most of the timing
 * answers come straight from lib/credits/reset.ts, lib/credits/autofill.ts
 * and runAutoFill in lib/data; change the answer when the code changes.
 *
 * An answer is a list of paragraphs; a nested list is a bulleted list.
 * No em or en dashes anywhere (CLAUDE.md, "Writing the interface").
 */

export type HelpTopicId =
  | "start"
  | "wallet"
  | "tracker"
  | "autofill"
  | "dates"
  | "tools"
  | "billing"
  | "account"
  | "privacy";

export type HelpTopic = {
  id: HelpTopicId;
  title: string;
  /** Short label for a filter chip. */
  short: string;
  blurb: string;
};

export type HelpArticle = {
  /** Stable: the FAQ page's anchor (/faq#id) and the search result's link. */
  id: string;
  topic: HelpTopicId;
  question: string;
  answer: (string | string[])[];
  /** Pages to go next. */
  links?: { label: string; href: string }[];
  /** Extra words people search with that the text does not use. */
  keywords?: string[];
};

export const HELP_TOPICS: HelpTopic[] = [
  { id: "start", title: "Getting started", short: "Start", blurb: "What CreditDash is, the demo, and which cards it knows." },
  { id: "wallet", title: "Wallet and cards", short: "Wallet", blurb: "Adding cards, which card to use, and chosen categories." },
  { id: "tracker", title: "Tracker and credits", short: "Tracker", blurb: "Ticking credits, partial amounts, totals, hiding and notes." },
  { id: "autofill", title: "Auto-fill", short: "Auto-fill", blurb: "What it ticks, when, and what happens when things change." },
  { id: "dates", title: "Resets, dates and years", short: "Dates", blurb: "Calendar and anniversary credits, time zones and New Year." },
  { id: "tools", title: "Calculators, Points and Compare", short: "Tools", blurb: "Valuations, the annual fee check and comparing cards." },
  { id: "billing", title: "Plans and billing", short: "Billing", blurb: "Free and Premium, paying, cancelling and invoices." },
  { id: "account", title: "Account and sign-in", short: "Account", blurb: "Signing in, devices, exporting and deleting your account." },
  { id: "privacy", title: "Privacy and card data", short: "Privacy", blurb: "What is stored, where, and how card details are checked." },
];

const ISSUERS = [...new Set(CARDS.map((c) => c.issuer))];
const NAMED = ["American Express", "Chase", "Capital One", "Citi", "Bilt"].filter((i) => ISSUERS.includes(i));
const PRICES = `$${PREMIUM_PRICE_MONTHLY} a month or $${PREMIUM_PRICE_YEARLY} a year`;

export const HELP: HelpArticle[] = [
  // ------------------------------------------------------------ Getting started
  {
    id: "free-tracker",
    topic: "start",
    question: "Is there a free credit card benefits tracker?",
    answer: [
      `Yes. CreditDash is free for ${cardCount(FREE_CARD_LIMIT)}, with full credit tracking and every calculator, and has no ads. Premium is ${PRICES} for unlimited cards, auto-fill and notes. The demo is free with no account at all.`,
    ],
    links: [{ label: "Pricing", href: "/pricing" }],
    keywords: ["cost", "price", "free plan"],
  },
  {
    id: "demo-or-account",
    topic: "start",
    question: "Do I need an account to use it?",
    answer: [
      "No. Open the dashboard and you are in the demo: every page works, and what you enter is saved in this browser only.",
      "An account saves your wallet to CreditDash instead, so it is the same on every device you sign in on. The first time you sign in to an empty account, the Wallet offers once to bring over the cards from the demo in that browser.",
    ],
    links: [
      { label: "Open the demo", href: "/wallet" },
      { label: "Sign in", href: "/signin" },
    ],
    keywords: ["demo", "sign up", "register", "guest"],
  },
  {
    id: "no-bank-login",
    topic: "start",
    question: "Do I need to link my bank account or enter my card number?",
    answer: [
      "No. You pick the cards you own from a list and tick off credits by hand. CreditDash never asks for a card number, expiry date, security code or bank login, and has no field for any of them.",
    ],
    keywords: ["plaid", "connect bank", "safe", "security"],
  },
  {
    id: "supported-cards",
    topic: "start",
    question: "Which credit cards does CreditDash support?",
    answer: [
      `${CARDS.length} cards so far, from ${NAMED.join(", ")} and others, each checked against the issuer's own terms. Cash back cards are included, and more cards are added as their terms are checked.`,
      "If a card ever shows \"Details coming soon\", you can still add it to your wallet; its rates and credits fill in later with nothing for you to redo. Missing a card? Email hello@creditdash.co and it is added.",
    ],
    links: [{ label: "Browse every card", href: "/cards" }],
    keywords: ["catalog", "missing card", "add a card", "coming soon"],
  },
  {
    id: "missing-card",
    topic: "start",
    question: "I can't find my card. Can you add it?",
    answer: [
      "Yes. If your card is not in the list yet, email hello@creditdash.co with the card's name and the bank that issues it. We check its earn rates, credits and fee against the issuer's own pages and add it, usually within a few days. It then shows when you search, ready to add to your wallet.",
      "Before emailing, try searching by the bank's short name (amex, bofa, capone) or a word from the card's name, since some cards are listed under their full name, like \"Capital One Venture X Rewards\".",
    ],
    links: [
      { label: "Email hello@creditdash.co", href: "mailto:hello@creditdash.co?subject=Please%20add%20my%20card" },
      { label: "Browse every card", href: "/cards" },
    ],
    keywords: [
      "can't find my card",
      "cant find my card",
      "don't have my card",
      "dont have card",
      "card not listed",
      "missing card",
      "card not found",
      "request a card",
      "add my card",
      "card missing",
      "not in the list",
      "my card isnt here",
      "my card isn't here",
    ],
  },
  {
    id: "track-amex-credits",
    topic: "start",
    question: "How do I keep track of my Amex credits?",
    answer: [
      "Add your American Express card and the Tracker lists each of its credits, such as Uber Cash, the dining credit and the Resy credit, with how much each is worth and when it resets. Tick a month, quarter or half year off as you use it, and the Tracker keeps the running total and shows what expires soon.",
    ],
    links: [{ label: "Open the Tracker", href: "/tracker" }],
    keywords: ["american express", "uber cash", "resy", "statement credits"],
  },

  // ------------------------------------------------------------ Wallet
  {
    id: "which-card",
    topic: "wallet",
    question: "Which credit card should I use for each purchase?",
    answer: [
      "Pick what you are buying, such as dining, groceries or flights, or search for the store, and CreditDash ranks the cards you own by what that purchase earns. It ranks on value, using what your points are worth to you, rather than just comparing multipliers.",
    ],
    links: [{ label: "Open the Wallet", href: "/wallet" }],
    keywords: ["best card", "use which card", "store search", "merchant"],
  },
  {
    id: "add-remove-reorder",
    topic: "wallet",
    question: "How do I add, remove or reorder my cards?",
    answer: [
      [
        "Add: press Add cards under \"Use which card?\" in the Wallet, tick every card you hold and confirm once.",
        "Reorder or remove: press Edit. Drag cards into order (on a phone, press and hold first) and mark any to remove. Nothing changes until you press Save changes, and removing asks you to confirm.",
      ],
      "The order matters on the Free plan: if you ever hold more cards than your plan allows, the first ones in your order are the ones shown.",
    ],
    keywords: ["delete card", "sort", "edit wallet", "drag"],
  },
  {
    id: "remove-card-history",
    topic: "wallet",
    question: "What happens to a card's history if I remove it?",
    answer: [
      "Removing a card deletes everything recorded for it: every period you ticked, in every year, and its notes. Adding the same card again starts it empty. If you might want the history, keep the card and hide the credits you do not use instead.",
    ],
    links: [{ label: "Hiding a credit", href: "/faq#hide-credit" }],
    keywords: ["delete", "lost history", "re-add"],
  },
  {
    id: "card-dot",
    topic: "wallet",
    question: "What does the red dot on a card or in the menu mean?",
    answer: [
      [
        "On a card in your Wallet: something about that card has changed since you last opened it, such as a credit's amount, where it counts or a new condition. Open the card and the changes are listed at the top. The dot then goes, on every device you are signed in on.",
        "On Settings: there is something new on the updates page, which lists every change to CreditDash in plain words. Opening it clears the dot in that browser.",
      ],
    ],
    links: [{ label: "See what's new", href: "/updates" }],
    keywords: ["notification", "badge", "updated", "changes", "patch notes", "changelog", "what's new"],
  },
  {
    id: "sort-filter",
    topic: "wallet",
    question: "Do Sort and Filter change my saved order?",
    answer: [
      "No. Sort and Filter only change what you are looking at. Your saved order, which Edit sets, stays as it is.",
    ],
  },
  {
    id: "chosen-categories",
    topic: "wallet",
    question: "My card lets me choose my bonus category. How do I set it?",
    answer: [
      "Cards such as Bank of America Customized Cash and US Bank Cash+ earn their bonus on categories you pick. Open the card in the Wallet and choose under How it earns. Your pick is saved with the card and the rankings use it straight away.",
      "Until you pick, the issuer's default applies where there is one (gas for Customized Cash); otherwise the card earns its base rate. CreditDash only records your choice: you still need to set it with the issuer.",
    ],
    keywords: ["customized cash", "cash+", "pick category", "choice"],
  },
  {
    id: "rotating-categories",
    topic: "wallet",
    question: "How are rotating 5% categories handled?",
    answer: [
      "Cards like Discover it and Chase Freedom Flex earn 5% on categories that change each calendar quarter. CreditDash uses the current quarter's categories, and says \"once activated\", because you still have to activate them with the issuer each quarter. A quarter the issuer has not announced yet earns the base rate until it is added.",
    ],
    keywords: ["discover", "freedom flex", "quarterly", "activate"],
  },
  {
    id: "asterisk-rates",
    topic: "wallet",
    question: "Why do some rates have an asterisk?",
    answer: [
      "The asterisk marks a rate that only applies through one channel, such as hotels booked through Capital One Travel, or a hotel card at its own brand. The footnote under the card says where, and the card details always give the rate everywhere else too.",
    ],
    keywords: ["boost", "portal", "travel portal"],
  },

  // ------------------------------------------------------------ Tracker
  {
    id: "tick-credit",
    topic: "tracker",
    question: "How do I mark a credit as used?",
    answer: [
      "Tap a period's box to mark it used in full, and tap again to clear it. You can also press and slide across several boxes: the first box decides whether they fill or clear. Each box is one period: a month, a quarter, half a year or the year, depending on the credit.",
    ],
    keywords: ["tick", "check off", "mark used", "boxes"],
  },
  {
    id: "partial-amount",
    topic: "tracker",
    question: "I only used part of a credit. Can I record that?",
    answer: [
      "Yes. Press the pencil beside the credit (Enter amounts) and type the dollars used for each period. The box fills partway, and the totals use your exact amounts.",
    ],
    keywords: ["partial", "half", "some of", "amount", "pencil"],
  },
  {
    id: "undo",
    topic: "tracker",
    question: "I changed something by mistake. Can I undo it?",
    answer: [
      [
        "Press Undo on the bar that appears after each change, or the Undo button in the sidebar (at the top of the page on a phone).",
        "On a keyboard, Ctrl+Z undoes and Ctrl+Y redoes (Cmd+Z and Cmd+Shift+Z on a Mac), anywhere outside a text box.",
      ],
      "Undo covers ticks and amounts, Customize, the opened date, card order and names, adding and removing cards (a removed card comes back with its history), point balances and valuations. Sliding across several boxes undoes as one step. Undo history lasts until you reload the page.",
    ],
    keywords: ["undo", "redo", "mistake", "accidentally", "ctrl z", "revert", "go back", "unticked"],
  },
  {
    id: "totals",
    topic: "tracker",
    question: "What do Credits used, Credits left and Resetting soon mean?",
    answer: [
      [
        "Credits used: the dollars you have marked as used this year, auto-filled ones included and named. The big figure is rounded to the dollar; the exact amount is under it.",
        "Credits left: what is left of this year's credits.",
        "Resetting soon: credits whose current period ends within 31 days and still has money left, soonest first.",
        "Points: your balance in the card's program, if you entered one on the Points page. Under All cards, the value of every balance you entered.",
      ],
      "All cards, first in the Tracker's card row, adds these up across your wallet and lists each card with what it has used; tap a card to see its own. Hidden credits are left out of all of these.",
    ],
    keywords: ["summary", "numbers", "expiring", "fee earned back", "overview", "all cards", "total", "used", "still available"],
  },
  {
    id: "not-in-resetting-soon",
    topic: "tracker",
    question: "Why is a credit missing from Resetting soon?",
    answer: [
      "Resetting soon only lists money you could still lose. A credit is left out when its current period is fully used (auto-filled counts as used), when the period has more than 31 days to run, or when the credit is hidden.",
    ],
    keywords: ["reminder", "expiring", "missing"],
  },
  {
    id: "hide-credit",
    topic: "tracker",
    question: "What does hiding a credit do?",
    answer: [
      "In Customize (on the card's Tracker), the eye button hides a credit you do not use. It leaves the list and every total, and never appears in Resetting soon. Hiding also switches its auto-fill off. Nothing is deleted: anything you ticked is kept, and showing the credit again brings it all back.",
      "Reset layout in Customize shows every credit again in the catalog's order and colours. It leaves auto-fill, its marks and the card's chosen categories as they are.",
    ],
    links: [{ label: "Auto-fill and hidden credits", href: "/faq#autofill-hidden" }],
    keywords: ["customize", "remove credit", "eye", "visible"],
  },
  {
    id: "customize",
    topic: "tracker",
    question: "Can I change the order or colour of credits?",
    answer: [
      "Yes. Open Customize on the card's Tracker: drag credits into the order you want, pick a colour for any credit, and hide the ones you do not use. It is saved per card, with your account.",
    ],
    keywords: ["colour", "color", "order", "rearrange"],
  },
  {
    id: "notes",
    topic: "tracker",
    question: "How do notes work?",
    answer: [
      "With Premium, the notepad button beside any credit opens a note under it, and its first line shows under the credit. The Notes page holds a general note and every credit note, all together or by card. Notes save a moment after you stop typing; emptying one deletes it.",
      "On the Free plan you can still read and delete notes you made while on Premium. Removing a card deletes its notes.",
    ],
    links: [{ label: "Open Notes", href: "/notes" }],
    keywords: ["notepad", "write", "reminder"],
  },
  {
    id: "credit-changed",
    topic: "tracker",
    question: "A card's credit changed or disappeared. What happens to my ticks?",
    answer: [
      "When an issuer changes a credit's amount or how often it resets, CreditDash adds it as a new credit, so your old ticks are never read under the new rules. The old ticks are kept, but no longer shown.",
      "A limited-time credit shows \"Limited, ends\" and its end date, and stops after that date. Each card's details list the source and every change to its credits under Source and history.",
    ],
    keywords: ["new terms", "missing credit", "limited time"],
  },

  // ------------------------------------------------------------ Auto-fill
  {
    id: "autofill-what",
    topic: "autofill",
    question: "What is auto-fill?",
    answer: [
      "Auto-fill is for credits you use every time, like a monthly streaming credit. Switch it on for a credit in Customize and CreditDash marks each new period as used, in full, as soon as it starts. It is part of Premium.",
      "Auto-filled boxes are striped with a lightning mark, and the totals say how much was auto-filled.",
    ],
    links: [{ label: "Open the Tracker", href: "/tracker" }],
    keywords: ["automatic", "auto fill", "autofill", "lightning"],
  },
  {
    id: "autofill-when",
    topic: "autofill",
    question: "When exactly does auto-fill tick a credit?",
    answer: [
      "At midnight where you are, on the first day of each period: the 1st of the month for a monthly calendar credit, or your card anniversary for an anniversary credit.",
      "Auto-fill runs in the app on your device, not on a server. If CreditDash is open at midnight, the box fills then. If not, it fills the next time you open CreditDash on any device you are signed in on, and it catches up every period you missed, not just the latest one.",
    ],
    keywords: ["midnight", "time", "offline", "phone off", "catch up"],
  },
  {
    id: "autofill-switch-on",
    topic: "autofill",
    question: "If I switch auto-fill on halfway through a month, what gets filled?",
    answer: [
      "The period that is running now is filled straight away, in full, and nothing before it. Earlier months stay as you left them. From then on each new period fills as it starts.",
      "Switching it on fills the current period in full even if you had entered part of it. If you really only used part, change that period with Enter amounts afterwards.",
    ],
    keywords: ["turn on", "enable", "start", "mid month"],
  },
  {
    id: "autofill-new-year",
    topic: "autofill",
    question: "Does auto-fill continue after December into January?",
    answer: [
      "Yes. Auto-fill works period by period, not year by year, so nothing needs switching on again. At midnight on 1 January a monthly credit's January box fills, a calendar quarterly credit's first quarter fills, and a calendar yearly credit's new year fills.",
      "An anniversary credit carries on from your card anniversary in the same way. December's ticks stay in last year, which you can still open with the year switcher.",
    ],
    links: [{ label: "What happens on 1 January", href: "/faq#new-year" }],
    keywords: ["january", "new year", "december", "2027", "renew"],
  },
  {
    id: "autofill-partial",
    topic: "autofill",
    question: "Can auto-fill record a partial amount?",
    answer: [
      "No. Auto-fill always marks a period as used in full. If you used less, open Enter amounts and type what you actually used for that period. Your number stays, and the lightning mark goes, because the period is now yours rather than auto-filled.",
    ],
    keywords: ["partial", "half", "amount", "less"],
  },
  {
    id: "autofill-untick",
    topic: "autofill",
    question: "What if I untick a period auto-fill marked?",
    answer: [
      "It stays unticked. Auto-fill only fills a period once, as it starts, so it will not tick that period again. The next period still fills as normal.",
    ],
    keywords: ["undo", "clear", "uncheck", "did not use"],
  },
  {
    id: "autofill-hidden",
    topic: "autofill",
    question: "What happens if I auto-fill a credit and then hide it?",
    answer: [
      "Hiding a credit switches its auto-fill off, so nothing is ticked while you cannot see it. The periods it already filled keep their ticks and lightning marks.",
      "If you show the credit again, auto-fill stays off until you switch it back on. Switching it on fills the period running then, and the periods you missed while it was hidden stay as they are.",
    ],
    links: [{ label: "Hiding a credit", href: "/faq#hide-credit" }],
    keywords: ["hide", "hidden", "visible list", "remove from list", "eye"],
  },
  {
    id: "autofill-off",
    topic: "autofill",
    question: "What happens when I switch auto-fill off?",
    answer: [
      "No new periods are filled from then on. Periods it already filled stay marked as used, with their lightning marks, until you change them.",
    ],
    keywords: ["turn off", "disable", "stop"],
  },
  {
    id: "autofill-free",
    topic: "autofill",
    question: "What happens to auto-fill if I go back to the Free plan?",
    answer: [
      "Your auto-fill choices are kept, but nothing is ticked while you are on Free. If you return to Premium, auto-fill catches up: every period that started while you were on Free is filled at once, marked with the lightning mark. Untick any you did not use.",
    ],
    keywords: ["downgrade", "cancel premium", "free plan"],
  },
  {
    id: "autofill-limited",
    topic: "autofill",
    question: "Does auto-fill keep going after a limited-time credit ends?",
    answer: [
      "No. A limited-time credit is never filled for a period after its end date, so auto-fill stops on its own.",
    ],
    keywords: ["ends", "expired credit"],
  },
  {
    id: "autofill-devices",
    topic: "autofill",
    question: "I use CreditDash on two devices. Will auto-fill tick twice?",
    answer: [
      "No. A period can only be marked used once. If both devices check at the same moment, they write the same thing, so nothing is doubled.",
    ],
    keywords: ["phone and laptop", "sync", "duplicate"],
  },

  // ------------------------------------------------------------ Dates
  {
    id: "calendar-vs-anniversary",
    topic: "dates",
    question: "Does it know when each credit resets?",
    answer: [
      "Yes. Some credits reset with the calendar year and others on your card anniversary, so a card opened in November has quarters starting in November, February, May and August. You enter the date each card was opened and every credit resets on its real date.",
      "Each credit says how it resets, for example \"$10 a month, resets on the 1st of each month\" or \"twice a year, resets in Jan and Jul\".",
    ],
    keywords: ["anniversary", "calendar year", "reset date"],
  },
  {
    id: "opened-date",
    topic: "dates",
    question: "How do I set the date my card was opened?",
    answer: [
      "On the card's Tracker, use Opened on. It sets your card anniversary, month and day, so anniversary credits reset on the right date. An anniversary on the 29th, 30th or 31st falls on the last day of shorter months.",
      "An earlier opened date also unlocks earlier years in the year switcher, so you can fill in your history.",
    ],
    keywords: ["anniversary date", "opened on", "account open"],
  },
  {
    id: "new-year",
    topic: "dates",
    question: "What happens on 1 January?",
    answer: [
      "At midnight on 1 January, in your device's time, the Tracker moves to the new year by itself, even if it is open on screen.",
      [
        "Calendar credits start the new year with empty boxes, or filled ones if auto-fill is on.",
        "Anniversary credits carry on until your card anniversary, because their year is not over. A card year that started last year and is still running shows in both years.",
        "Last year is not lost: pick it in the year switcher above the Tracker to see or change it.",
      ],
    ],
    links: [{ label: "Auto-fill in January", href: "/faq#autofill-new-year" }],
    keywords: ["january", "new year", "2027", "rollover", "year end"],
  },
  {
    id: "past-years",
    topic: "dates",
    question: "Can I fill in or change past years?",
    answer: [
      "Yes. The year switcher above the Tracker runs from the year the card was opened to this one. A past year can be ticked and changed like the current one, and is saved under that year.",
      "Past years show the card's credits as they are today, so a credit added recently also appears in earlier years. Leave those boxes empty.",
    ],
    keywords: ["history", "last year", "2025", "previous year"],
  },
  {
    id: "time-zone",
    topic: "dates",
    question: "Which time zone does CreditDash use?",
    answer: [
      "Your device's. Periods start and end at midnight where your device is, and the Tracker and auto-fill follow your device's clock when you travel.",
      "Issuers may count by their own time zone, so on the last day of a period, use a credit with a little time to spare.",
    ],
    keywords: ["timezone", "travel", "midnight", "clock"],
  },

  // ------------------------------------------------------------ Tools
  {
    id: "valuations",
    topic: "tools",
    question: "What are point valuations, and should I change them?",
    answer: [
      "A valuation is what one point or mile is worth to you, in cents. CreditDash starts every program at its own default, never above 1 cent, and every dollar figure in the app uses your valuations: rankings, the calculators and the Points page.",
      "If you redeem for more, say transferring to airlines, set a higher value on the Points page or from any calculator. Cash back is always worth exactly 1 cent.",
    ],
    links: [{ label: "Open Points", href: "/points" }],
    keywords: ["cents per point", "cpp", "worth"],
  },
  {
    id: "fee-worth-it",
    topic: "tools",
    question: "How do I know if a card's annual fee is worth it?",
    answer: [
      "Is this card worth it? adds up the credits you used, any free nights or certificates you use, and what your points are worth at your own valuation, then sets that against the fee. Through the year, the Tracker shows how much of the fee your credits have earned back, so a card that is not paying for itself shows it before the renewal.",
    ],
    links: [{ label: "Open Calculators", href: "/calculators" }],
    keywords: ["annual fee", "keep or cancel", "break even"],
  },
  {
    id: "travel-perks",
    topic: "tools",
    question: "Can it track travel perks like lounge access and free nights?",
    answer: [
      "Each card's details list its travel perks: lounge access, hotel and airline status, free night awards, companion certificates and free checked bags. The annual fee calculator counts the free nights and certificates you actually use toward what the card is worth to you.",
    ],
    keywords: ["lounge", "free night", "status", "companion"],
  },
  {
    id: "compare",
    topic: "tools",
    question: "How does Compare work?",
    answer: [
      "Compare puts up to three cards side by side, any cards from the catalog, not only yours. The best value in each row is in bold, judged at your valuations. Jump to a section or spend category from the list beside it.",
    ],
    links: [{ label: "Open Compare", href: "/compare" }],
    keywords: ["side by side", "versus"],
  },
  {
    id: "award-vs-cash",
    topic: "tools",
    question: "Should I pay with points or cash?",
    answer: [
      "Award vs cash on the Calculators page works it out. Enter the cash price, the points price and any fees on the award. It works out what each point would be worth on that booking, allowing for the rewards paying cash would earn, and compares that with your valuation. Within 10% either way it calls it a close call.",
    ],
    links: [{ label: "Open Calculators", href: "/calculators" }],
    keywords: ["redeem", "award", "book with points"],
  },

  // ------------------------------------------------------------ Billing
  {
    id: "plans",
    topic: "billing",
    question: "What is the difference between Free and Premium?",
    answer: [
      `Free is ${cardCount(FREE_CARD_LIMIT)} with full credit tracking, every calculator, Compare and Points. Premium is ${PRICES} and adds unlimited cards, auto-fill and notes.`,
    ],
    links: [{ label: "Pricing", href: "/pricing" }],
    keywords: ["premium", "upgrade", "features", "limit"],
  },
  {
    id: "upgrade",
    topic: "billing",
    question: "How do I upgrade to Premium?",
    answer: [
      "Choose monthly or yearly on the Pricing page, or under Plan in Settings. Payment happens on Stripe's own checkout page; CreditDash never sees your card details. Premium switches on as soon as Stripe confirms the payment.",
    ],
    links: [
      { label: "Pricing", href: "/pricing" },
      { label: "Settings", href: "/settings#plan" },
    ],
    keywords: ["pay", "subscribe", "stripe", "checkout"],
  },
  {
    id: "cancel",
    topic: "billing",
    question: "How do I cancel Premium?",
    answer: [
      "In Settings, press Manage billing, which opens Stripe's billing page, and cancel there. Premium stays on until the end of the month or year you have paid for, and you are not charged again. If cancelling would hide some of your cards, Settings tells you first.",
      "There are no refunds for part of a month or year, unless the law where you live says otherwise.",
    ],
    links: [{ label: "Settings", href: "/settings#plan" }],
    keywords: ["unsubscribe", "stop paying", "refund"],
  },
  {
    id: "downgrade-cards",
    topic: "billing",
    question: "What happens to my cards if I go back to Free?",
    answer: [
      `The first ${cardCount(FREE_CARD_LIMIT)} in your wallet's order stays, and the rest are hidden, never deleted. Their history stays too, and they all come back if you return to Premium. While you hold more cards than Free allows, you cannot add another.`,
    ],
    keywords: ["downgrade", "lost cards", "hidden cards"],
  },
  {
    id: "invoices",
    topic: "billing",
    question: "Where are my invoices, and how do I change my payment card?",
    answer: [
      "Both are on Stripe's billing page: in Settings, press Manage billing.",
    ],
    links: [{ label: "Settings", href: "/settings#plan" }],
    keywords: ["receipt", "invoice", "update card", "payment method"],
  },
  {
    id: "switch-interval",
    topic: "billing",
    question: "Can I switch between monthly and yearly?",
    answer: [
      "Not from the billing page yet. Email hello@creditdash.co and the switch is made for you, or cancel and choose the other plan once the current period ends.",
    ],
    keywords: ["annual billing", "monthly to yearly", "change plan"],
  },
  {
    id: "failed-payment",
    topic: "billing",
    question: "What happens if a renewal payment fails?",
    answer: [
      "Stripe tries again over the following days, and Premium stays on meanwhile. If it still cannot collect, Premium ends and your account goes back to Free. Update your card under Manage billing to avoid that.",
    ],
    keywords: ["declined", "past due", "expired card"],
  },

  // ------------------------------------------------------------ Account
  {
    id: "sign-in",
    topic: "account",
    question: "How do I sign in?",
    answer: [
      "With Google, or with your email address: CreditDash emails you a link and a 6-digit code. Open the link, or type the code on the sign-in page. The code helps when your mail app opens links in a different browser. There is no password to remember.",
    ],
    links: [{ label: "Sign in", href: "/signin" }],
    keywords: ["login", "log in", "password", "google", "magic link", "code"],
  },
  {
    id: "no-email",
    topic: "account",
    question: "My sign-in email has not arrived.",
    answer: [
      "Check spam or promotions for a message from signin@creditdash.co, then try again a minute later; use the code from the newest email. If it still does not come, sign in with Google, or email hello@creditdash.co.",
    ],
    keywords: ["email not received", "spam", "code not working"],
  },
  {
    id: "devices",
    topic: "account",
    question: "Can I use CreditDash on my phone and my computer?",
    answer: [
      "Yes. Sign in on both and they share one wallet. A change made on one shows on the other the next time it loads. You can also add CreditDash to your phone's home screen from the browser's share or menu button, and it opens like an app.",
    ],
    keywords: ["sync", "mobile", "app", "install", "home screen"],
  },
  {
    id: "export",
    topic: "account",
    question: "Can I export my data?",
    answer: [
      "Settings has Export as CSV, which downloads your cards: name, issuer, nickname, annual fee, program and opened date. It does not include the credits you ticked yet.",
    ],
    links: [{ label: "Settings", href: "/settings" }],
    keywords: ["download", "csv", "spreadsheet", "backup"],
  },
  {
    id: "delete-account",
    topic: "account",
    question: "How do I delete my account?",
    answer: [
      "In Settings, press Delete account and confirm. Your cards, credit history, notes, balances and valuations are deleted, and any Premium subscription is cancelled at once, without a refund for the rest of the period. This cannot be undone.",
    ],
    links: [{ label: "Settings", href: "/settings#account" }],
    keywords: ["remove account", "close account", "erase"],
  },

  // ------------------------------------------------------------ Privacy
  {
    id: "what-is-stored",
    topic: "privacy",
    question: "What does CreditDash store, and where?",
    answer: [
      "With an account: your email, your first name from Google if you sign in that way, the cards you added, what you ticked, your balances, valuations and notes. They are kept in CreditDash's database, and only your account can read them.",
      "In the demo, everything stays in your browser. A signed-in browser also keeps a copy of your wallet so it appears at once, without your email or notes, removed when you sign out or after 30 days.",
    ],
    links: [{ label: "Privacy", href: "/privacy" }],
    keywords: ["data", "privacy", "database", "stored"],
  },
  {
    id: "card-data-accuracy",
    topic: "privacy",
    question: "How accurate are the card details?",
    answer: [
      "Every card is checked against the issuer's own pages, and each card's details show when it was last checked and link to the source. Issuers change benefits often, so confirm anything that matters with your issuer. Spot a mistake? Use Report a mistake on the card's details, or email hello@creditdash.co.",
    ],
    links: [{ label: "Browse every card", href: "/cards" }],
    keywords: ["wrong", "outdated", "mistake", "verified"],
  },
  {
    id: "advice",
    topic: "privacy",
    question: "Is CreditDash financial advice?",
    answer: [
      "No. It organises the benefits of cards you already hold and does the arithmetic. It does not recommend opening, closing or applying for cards, and it has no ads or paid placements.",
    ],
    keywords: ["advice", "recommendation", "affiliate"],
  },
];

/** The text of an answer, flattened for JSON-LD and search. */
export function answerText(article: HelpArticle): string {
  return article.answer.map((part) => (Array.isArray(part) ? part.join(" ") : part)).join(" ");
}
