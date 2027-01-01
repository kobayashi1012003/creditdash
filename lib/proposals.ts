import type { Category } from "@/lib/categories";
import type { Card } from "@/data/types";
import { PERIOD_COUNT } from "./credits/reset.ts";

/**
 * Proposed changes to the card catalog: what one is, and whether a file in
 * data/proposals/ is a sound one. /admin lists them, read-only; nothing here
 * edits a card (CLAUDE.md, "Proposed card changes").
 *
 * Proposal files will be written by a job that reads news pages, so a file is
 * untrusted until `validateProposal` has passed it: nothing may show a
 * proposal's contents before then.
 *
 * Runtime imports stay relative with their extension, so `node --test` runs
 * the tests directly.
 */

export type ProposalTarget =
  | { kind: "card"; field: "annualFee" | "firstYearFee" | "foreignTransactionFee" | "loungeAccess" }
  | { kind: "earnRate"; category: Category; field: "multiplier" | "cap" }
  | { kind: "credit"; creditId: string; field: "name" | "amount" | "period" | "notes" | "endsOn" }
  /** No existing field to point at (a brand new credit). Needs `unmodelled`. */
  | { kind: "other" };

export type ProposalValue = string | number | null;

export type Proposal = {
  /** Also the file's name, without .json. */
  id: string;
  cardId: string;
  target: ProposalTarget;
  /** What the catalog says today. Null when the field is not set. */
  oldValue: ProposalValue;
  newValue: ProposalValue;
  /** ISO date the change takes effect, null when not known. */
  effectiveDate: string | null;
  sources: { outlet: string; url: string }[];
  /** "issuer-confirmed": set by the owner, who opened the release or issuer page. "reported": news only. */
  label: "issuer-confirmed" | "reported";
  status: "pending" | "needs-review" | "applied" | "rejected";
  /** What the card data cannot express about this change. */
  unmodelled?: string;
  /** ISO date. */
  createdAt: string;
  /** ISO date it was applied or rejected. Only on a closed proposal. */
  decidedAt?: string;
  /** One line. Only on a rejected proposal. */
  rejectedReason?: string;
  /** A made-up proposal. Shown with a Test tag, never applied. */
  test?: true;
};

export type ProposalCheck =
  | { ok: true; proposal: Proposal }
  | { ok: false; errors: string[] };

export const MAX_ID = 80;
export const MAX_OUTLET = 80;
export const MAX_URL = 500;
export const MAX_TEXT = 500;
export const MAX_SOURCES = 10;

const KEYS = [
  "id", "cardId", "target", "oldValue", "newValue", "effectiveDate",
  "sources", "label", "status", "unmodelled", "createdAt",
  "decidedAt", "rejectedReason", "test",
];
const LABELS = ["issuer-confirmed", "reported"];
const STATUSES = ["pending", "needs-review", "applied", "rejected"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** Control and invisible formatting characters, which can disguise text. */
const HIDDEN = /[\p{Cc}\p{Cf}\u2028\u2029]/u;

type Obj = Record<string, unknown>;
type Rule = (v: unknown) => boolean;

const isObject = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim() !== "" && v.length <= max && !HIDDEN.test(v);

/** A real calendar date written YYYY-MM-DD. */
function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function isHttpsUrl(v: unknown): v is string {
  if (!isText(v, MAX_URL) || /\s/.test(v)) return false;
  try {
    const url = new URL(v);
    // A user name in a link ("https://news.com@evil.test") disguises the host.
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

const amount: Rule = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const text: Rule = (v) => isText(v, MAX_TEXT);
const orNull = (rule: Rule): Rule => (v) => v === null || rule(v);

/** What each field can hold. A Map, so "constructor" is not a field. */
const FIELDS: Record<"card" | "earnRate" | "credit", Map<string, Rule>> = {
  card: new Map([
    ["annualFee", amount],
    ["firstYearFee", orNull(amount)],
    ["foreignTransactionFee", orNull(amount)],
    ["loungeAccess", orNull(text)],
  ]),
  earnRate: new Map([
    ["multiplier", amount],
    ["cap", orNull(amount)],
  ]),
  credit: new Map([
    ["name", text],
    ["amount", amount],
    ["period", (v) => typeof v === "string" && Object.hasOwn(PERIOD_COUNT, v)],
    ["notes", orNull(text)],
    ["endsOn", orNull(isIsoDate)],
  ]),
};

const extraKeys = (o: Obj, allowed: string[]) => Object.keys(o).some((k) => !allowed.includes(k));

/** Checks the target's shape and returns the rule its values must meet. */
function checkTarget(target: unknown, errors: string[]): Rule | null {
  if (!isObject(target)) {
    errors.push("target must be an object.");
    return null;
  }
  const { kind, field } = target;
  if (kind === "other") {
    if (extraKeys(target, ["kind"])) errors.push("target has a field that is not allowed.");
    return orNull(text);
  }
  if (kind !== "card" && kind !== "earnRate" && kind !== "credit") {
    errors.push("target.kind is not one we know.");
    return null;
  }
  const own = kind === "earnRate" ? ["category"] : kind === "credit" ? ["creditId"] : [];
  if (extraKeys(target, ["kind", "field", ...own])) {
    errors.push("target has a field that is not allowed.");
  }
  if (own.some((k) => typeof target[k] !== "string")) {
    errors.push(`target.${own[0]} must be text.`);
  }
  const rule = typeof field === "string" ? FIELDS[kind].get(field) : undefined;
  if (!rule) errors.push(`target.field is not one a ${kind} change can name.`);
  return rule ?? null;
}

/** The catalog's value at a target, or undefined when the target is not there. */
function currentValue(card: Card, target: ProposalTarget): ProposalValue | undefined {
  switch (target.kind) {
    case "card":
      return card[target.field] ?? null;
    case "earnRate": {
      const rate = card.earnRates.find((r) => r.category === target.category);
      return rate && rate[target.field];
    }
    case "credit": {
      const credit = card.credits.find((c) => c.id === target.creditId);
      return credit && (credit[target.field] ?? null);
    }
    case "other":
      return undefined;
  }
}

/** Waiting for the owner, rather than already applied or rejected. */
export const isOpen = (p: Pick<Proposal, "status">) =>
  p.status === "pending" || p.status === "needs-review";

/**
 * Every problem with one proposal file, or the proposal when there are none.
 * Messages name the field and never repeat its contents, so they are safe to
 * show for a file that failed.
 *
 * The target and old value are compared with the catalog only while the
 * proposal is open: once applied, the card holds the new value, and a credit
 * may have a new id.
 */
export function validateProposal(input: unknown, cards: Card[], fileName?: string): ProposalCheck {
  if (!isObject(input)) return { ok: false, errors: ["The file is not a JSON object."] };
  const errors: string[] = [];
  const p = input;

  if (extraKeys(p, KEYS)) errors.push("There is a field that is not allowed.");

  if (!isText(p.id, MAX_ID) || !ID.test(p.id)) {
    errors.push(`id must be lowercase words joined by hyphens, up to ${MAX_ID} characters.`);
  } else if (fileName !== undefined && fileName !== `${p.id}.json`) {
    errors.push("id must match the file name.");
  }

  const card = cards.find((c) => c.id === p.cardId);
  if (!card) errors.push("cardId is not a card in the catalog.");

  const problemsBefore = errors.length;
  const rule = checkTarget(p.target, errors);
  const targetOk = errors.length === problemsBefore;
  if (rule) {
    if (!rule(p.oldValue)) errors.push("oldValue is not a valid value for this field.");
    if (!rule(p.newValue)) errors.push("newValue is not a valid value for this field.");
  }
  if (p.oldValue === p.newValue) errors.push("oldValue and newValue are the same.");

  if (p.effectiveDate !== null && !isIsoDate(p.effectiveDate)) {
    errors.push("effectiveDate must be a real YYYY-MM-DD date, or null.");
  }
  if (!isIsoDate(p.createdAt)) errors.push("createdAt must be a real YYYY-MM-DD date.");

  if (!Array.isArray(p.sources) || p.sources.length < 1 || p.sources.length > MAX_SOURCES) {
    errors.push(`sources must list 1 to ${MAX_SOURCES} sources.`);
  } else {
    p.sources.forEach((s: unknown, i) => {
      if (!isObject(s) || extraKeys(s, ["outlet", "url"])) {
        errors.push(`Source ${i + 1} must have an outlet and a url, and nothing else.`);
        return;
      }
      if (!isText(s.outlet, MAX_OUTLET)) {
        errors.push(`Source ${i + 1}: outlet must be text, up to ${MAX_OUTLET} characters.`);
      }
      if (!isHttpsUrl(s.url)) {
        errors.push(`Source ${i + 1}: url must be a plain https link, up to ${MAX_URL} characters.`);
      }
    });
  }

  if (!LABELS.includes(p.label as string)) errors.push("label is not one we know.");
  if (!STATUSES.includes(p.status as string)) errors.push("status is not one we know.");

  if (p.unmodelled !== undefined && !isText(p.unmodelled, MAX_TEXT)) {
    errors.push(`unmodelled must be text, up to ${MAX_TEXT} characters.`);
  }
  if (isObject(p.target) && p.target.kind === "other" && p.unmodelled === undefined) {
    errors.push("A change with no field to point at needs an unmodelled note.");
  }
  if (p.status === "pending" && (p.label === "reported" || p.unmodelled !== undefined)) {
    errors.push("A reported or unmodelled change must be needs-review, not pending.");
  }
  const closed = p.status === "applied" || p.status === "rejected";
  if (closed ? !isIsoDate(p.decidedAt) : p.decidedAt !== undefined) {
    errors.push("decidedAt must be a real YYYY-MM-DD date once applied or rejected, and absent before.");
  }
  if (p.status === "rejected" ? !isText(p.rejectedReason, MAX_TEXT) : p.rejectedReason !== undefined) {
    errors.push(`rejectedReason must be one line, up to ${MAX_TEXT} characters, on a rejected proposal only.`);
  }
  if (p.test !== undefined && p.test !== true) errors.push("test can only be true.");

  const proposal = p as unknown as Proposal;
  if (card && targetOk && isOpen(proposal) && proposal.target.kind !== "other") {
    const now = currentValue(card, proposal.target);
    if (now === undefined) errors.push("target is not on this card.");
    else if (now !== p.oldValue) errors.push("oldValue does not match the card today.");
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, proposal };
}

/**
 * Where an open proposal stands against its effective date, by the device's
 * local date: "upcoming" before it, "due" from that day on.
 */
export function proposalTiming(
  p: Pick<Proposal, "status" | "effectiveDate">,
  today = new Date(),
): "upcoming" | "due" | null {
  if (!isOpen(p) || !p.effectiveDate) return null;
  const [y, m, d] = p.effectiveDate.split("-").map(Number);
  return today.getTime() < new Date(y, m - 1, d).getTime() ? "upcoming" : "due";
}
