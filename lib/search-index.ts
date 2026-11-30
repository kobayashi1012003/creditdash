import { CARDS } from "@/data/cards.seed";
import { HELP, HELP_TOPICS, answerText } from "@/data/help";
import { PROGRAM_LABELS } from "@/data/types";
import { cardPageSlug } from "@/lib/seo";
import { usd } from "@/lib/format";
import type { SearchEntry } from "@/lib/search";

/**
 * Everything the site search can find. Built from the catalog and the help
 * centre, so a new card or answer is searchable with no extra step. Loaded
 * only when the search opens (search-palette.tsx), never in a page's first
 * scripts.
 */

/** Filter chips, in order. "all" is not a group. */
export const SEARCH_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "cards", label: "Cards" },
  { id: "pages", label: "Pages" },
  ...HELP_TOPICS.map((t) => ({ id: t.id, label: t.short })),
];

const PAGES: SearchEntry[] = [
  { path: "/wallet", title: "Wallet", subtitle: "Your cards, and which one to use", keywords: "dashboard cards use which card add cards store search" },
  { path: "/tracker", title: "Tracker", subtitle: "Tick off credits as you use them", keywords: "credits statement credits reset tick used year history" },
  { path: "/calculators", title: "Calculators", subtitle: "Award vs cash, annual fee, spend value", keywords: "annual fee worth it award cash spend calculator" },
  { path: "/compare", title: "Compare", subtitle: "Up to three cards side by side", keywords: "versus side by side compare cards" },
  { path: "/points", title: "Points", subtitle: "Balances and what a point is worth to you", keywords: "valuation balance miles cents per point" },
  { path: "/notes", title: "Notes", subtitle: "A general note and notes on credits", keywords: "notepad notes reminders" },
  { path: "/settings", title: "Settings", subtitle: "Plan, billing, export and account", keywords: "account billing export csv delete plan theme" },
  { path: "/settings#plan", title: "Manage billing", subtitle: "Settings, Plan", keywords: "billing invoices payment card cancel subscription stripe premium upgrade" },
  { path: "/updates", title: "What's new", subtitle: "Every change to CreditDash, newest first", keywords: "updates changelog patch notes release notes new features changes" },
  { path: "/cards", title: "All cards", subtitle: "Every card CreditDash knows", keywords: "catalog browse cards list issuers" },
  { path: "/pricing", title: "Pricing", subtitle: "Free and Premium", keywords: "price cost premium free plan monthly yearly" },
  { path: "/features", title: "Features", subtitle: "What CreditDash does", keywords: "features overview" },
  { path: "/faq", title: "Help and FAQ", subtitle: "Every question, by topic", keywords: "help faq questions support" },
  { path: "/signin", title: "Sign in", subtitle: "Google or an email link", keywords: "login log in account sign up register" },
  { path: "/privacy", title: "Privacy", subtitle: "What is stored and where", keywords: "privacy data policy" },
  { path: "/terms", title: "Terms", subtitle: "Terms of use and billing terms", keywords: "terms conditions legal refund" },
  { path: "/about", title: "About", subtitle: "Who makes CreditDash", keywords: "about contact" },
].map(({ path, ...rest }) => ({ id: `page:${path}`, kind: "page" as const, group: "pages", href: path, ...rest }));

/** Short names people use for an issuer, searched with the card. */
const ISSUER_WORDS: Record<string, string> = {
  "American Express": "amex",
  "Bank of America": "bofa boa",
  "Capital One": "capone c1",
  "US Bank": "usb us bank u.s. bank",
  "Wells Fargo": "wf",
};

const CARD_ENTRIES: SearchEntry[] = CARDS.map((card) => ({
  id: `card:${card.id}`,
  kind: "card",
  group: "cards",
  title: card.name,
  subtitle: `${card.issuer}, ${card.annualFee === 0 ? "no annual fee" : `${usd(card.annualFee)} a year`}`,
  href: `/cards/${cardPageSlug(card)}`,
  keywords: [card.issuer, ISSUER_WORDS[card.issuer] ?? "", PROGRAM_LABELS[card.program], "credit card"].join(" "),
  body: [...card.credits.map((c) => c.name), ...(card.perks ?? []).map((p) => p.name)].join(" "),
}));

const HELP_ENTRIES: SearchEntry[] = HELP.map((a) => ({
  id: `help:${a.id}`,
  kind: "help",
  group: a.topic,
  title: a.question,
  subtitle: HELP_TOPICS.find((t) => t.id === a.topic)?.title,
  href: `/faq#${a.id}`,
  keywords: a.keywords?.join(" "),
  body: answerText(a),
}));

export const SEARCH_ENTRIES: SearchEntry[] = [...CARD_ENTRIES, ...PAGES, ...HELP_ENTRIES];

/** What the search shows before anything is typed. */
export const SUGGESTED = [
  "help:autofill-new-year",
  "help:autofill-hidden",
  "help:partial-amount",
  "help:new-year",
  "help:cancel",
  "page:/settings#plan",
];
