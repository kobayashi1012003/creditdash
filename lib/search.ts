/**
 * The site search (owner, 28 November 2026): help answers, pages and cards,
 * all on the device, with no service and no cost. The index is small (a few
 * hundred entries), so every keystroke scores every entry.
 *
 * Dependency-free apart from merchants.ts's string helpers, so `node --test`
 * runs its tests directly.
 *
 * How a query matches:
 *   - Case, punctuation and spacing are ignored ("auto-fill", "autofill" and
 *     "auto fill" are the same), and common shorthand is expanded ("amex",
 *     "csr", "bofa").
 *   - Filler words ("how do I", "what happens if") are dropped, so a whole
 *     question still finds its answer.
 *   - Every remaining word must be found in the entry when the query has one
 *     or two; a longer query (a whole question) needs most of them, and an
 *     entry that finds more of them ranks higher. A word
 *     counts most in the title, then the keywords, then the body; the start
 *     of a word counts (someone still typing), and so does one typo in a
 *     word of four letters or more (two from eight).
 */

import { editDistance, normalise, typoAllowance } from "./merchants.ts";

export type SearchKind = "card" | "help" | "page";

export type SearchEntry = {
  id: string;
  kind: SearchKind;
  /** A filter group: a help topic id, "cards" or "pages". */
  group: string;
  title: string;
  subtitle?: string;
  href: string;
  keywords?: string;
  body?: string;
};

export type SearchHit = { entry: SearchEntry; score: number };

/** Words that carry no meaning in a question. */
const STOP = new Set(
  "a an and are as at be can could do does did for from get how i if in is it its me my of on or should so that the then there this to was what when where which who why will with would you your about am but then happens happen want need also just still any some".split(
    " ",
  ),
);

/** Shorthand people type, and what it stands for. Keys are normalised. */
const ALIASES: Record<string, string> = {
  amex: "american express",
  csr: "sapphire reserve",
  csp: "sapphire preferred",
  cfu: "freedom unlimited",
  cff: "freedom flex",
  bofa: "bank of america",
  boa: "bank of america",
  usb: "us bank",
  usbank: "us bank",
  wf: "wells fargo",
  c1: "capital one",
  capone: "capital one",
  cap1: "capital one",
  plat: "platinum",
  autofill: "auto fill",
  login: "sign in",
  signin: "sign in",
  logout: "sign out",
  cancel: "cancel",
  refund: "refund",
  colour: "color",
};

/** The words a query must find, aliases expanded, filler removed. */
export function queryTerms(query: string): string[] {
  const words = normalise(query).split(" ").filter(Boolean);
  const out: string[] = [];
  for (const word of words) {
    const expanded = ALIASES[word];
    for (const w of (expanded ?? word).split(" ")) {
      if (!STOP.has(w) || words.length === 1) out.push(w);
    }
  }
  return [...new Set(out)];
}

type Field = { words: string[]; squashed: string; weight: number };

type Prepared = { entry: SearchEntry; fields: Field[] };

function field(text: string | undefined, weight: number): Field {
  // British and American spellings meet in the middle.
  const norm = normalise(text ?? "").replace(/colour/g, "color");
  return { words: norm.split(" ").filter(Boolean), squashed: norm.replace(/ /g, ""), weight };
}

/** Builds the normalised fields once, so a keystroke only compares. */
export function prepare(entries: SearchEntry[]): Prepared[] {
  return entries.map((entry) => ({
    entry,
    fields: [
      field(entry.title, 10),
      field(entry.keywords, 6),
      field(entry.subtitle, 4),
      field(entry.body, 1.5),
    ],
  }));
}

/** How well one word is found in one field: 0 when it is not. */
function termScore(term: string, f: Field): number {
  let best = 0;
  const max = typoAllowance(term.length);
  for (const w of f.words) {
    if (w === term) return f.weight * 1.2;
    if (w.startsWith(term)) best = Math.max(best, f.weight);
    else if (max > 0 && w.length >= 4 && editDistance(term, w, max) <= max) best = Math.max(best, f.weight * 0.6);
    else if (max > 0 && w.length > term.length && editDistance(term, w.slice(0, term.length), max) <= max)
      best = Math.max(best, f.weight * 0.45);
  }
  // Joined-up words: "autofill" in "auto fill", "chickfila".
  if (best === 0 && term.length >= 4 && f.squashed.includes(term)) best = f.weight * 0.8;
  return best;
}

/**
 * Entries matching every word of the query, best first. An empty query
 * matches nothing; the caller shows its own suggestions then.
 */
export function search(prepared: Prepared[], query: string, limit = 30): SearchHit[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const needed = terms.length <= 2 ? terms.length : Math.ceil(terms.length * 0.6);
  const hits: SearchHit[] = [];
  for (const p of prepared) {
    let total = 0;
    let found = 0;
    for (const term of terms) {
      let best = 0;
      for (const f of p.fields) best = Math.max(best, termScore(term, f));
      if (best > 0) found++;
      total += best;
    }
    if (found < needed) continue;
    total += found * 6;
    // The more of the title the query covers, the better: "gold" is all of
    // Gold but half of Business Gold.
    const titleWords = p.fields[0].words;
    if (titleWords.length > 0) {
      const covered = titleWords.filter((w) => terms.some((t) => w.startsWith(t))).length;
      total += (8 * covered) / titleWords.length;
    }
    hits.push({ entry: p.entry, score: total });
  }
  return hits
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit);
}

/** A term found in a word as typed: its start, or run together ("bluecash"). */
function plainMatch(term: string, words: string[], squashed: string): boolean {
  return words.some((w) => w.startsWith(term)) || (term.length >= 3 && squashed.includes(term));
}

/** One or two typos, for a word being typed or finished. */
function nearMatch(term: string, words: string[]): boolean {
  const max = typoAllowance(term.length);
  if (max === 0) return false;
  return words.some(
    (w) =>
      w.length >= 4 &&
      (editDistance(term, w, max) <= max ||
        (w.length > term.length && editDistance(term, w.slice(0, term.length), max) <= max)),
  );
}

/**
 * The cards a search in the card pickers finds (QA-25), in the order given:
 * the same shorthand and typo rules as the site search, on the name and the
 * bank. Every word must be found. Near misses are used only when nothing
 * matches as typed, since the pickers list by bank, not by how good a match
 * is, and a guess would sit among the real answers.
 */
export function matchCards<T extends { name: string; issuer: string }>(cards: readonly T[], query: string): T[] {
  const typed = normalise(query);
  if (!typed) return [...cards];
  const terms = queryTerms(query);
  const prepared = cards.map((card) => {
    const text = normalise(`${card.name} ${card.issuer}`);
    return { card, text, words: text.split(" "), squashed: text.replace(/ /g, "") };
  });
  const plain = prepared.filter(
    (c) => c.text.includes(typed) || (terms.length > 0 && terms.every((t) => plainMatch(t, c.words, c.squashed))),
  );
  const found =
    plain.length > 0 || terms.length === 0
      ? plain
      : prepared.filter((c) => terms.every((t) => plainMatch(t, c.words, c.squashed) || nearMatch(t, c.words)));
  return found.map((c) => c.card);
}
