import type { Card } from "@/data/types";
import type { BenefitChange } from "@/data/benefit-history";
import { localDate } from "./credits/autofill.ts";
import { isOpen, proposalTiming, validateProposal, type Proposal } from "./proposals.ts";

/**
 * Deciding a proposal: whether it can be applied, and the records applying
 * or rejecting one leaves (CLAUDE.md, "Proposed card changes"). Pure: the
 * card itself is edited by hand, and nothing here writes a file.
 *
 * Runtime imports stay relative with their extension, for `node --test`.
 */

export type ApplyPlan =
  /** Not now, and not by asking: the proposal itself is the problem. */
  | { kind: "refuse"; reasons: string[] }
  /** Sound, but its effective date is ahead. Leave the card and the file alone. */
  | { kind: "wait"; until: string }
  /** The owner has to answer these first; then plan again with `answered`. */
  | { kind: "ask"; questions: string[] }
  | {
      kind: "ready";
      proposal: Proposal;
      /** The credit needs a new id and a carry-over rule (CLAUDE.md, "Card data"). */
      needsNewCreditId: boolean;
      /** Other open proposals for the same field, out of date once this is applied. */
      overlaps: string[];
    };

export type ApplyOptions = {
  today?: Date;
  fileName?: string;
  /** Every other proposal that passed validation, to find overlaps. */
  others?: Proposal[];
  /** The owner has answered the questions. */
  answered?: boolean;
  /** Lets a `test` proposal through, for a run that is then discarded. */
  dryRun?: boolean;
};

/** Open proposals about the same field of the same card as `p`, besides itself. */
export function overlapping(p: Proposal, all: Proposal[]): Proposal[] {
  const key = targetKey(p);
  if (!key || !isOpen(p)) return [];
  return all.filter((o) => o.id !== p.id && isOpen(o) && targetKey(o) === key);
}

/** Null for "other", which names no field two proposals could share. */
function targetKey({ cardId, target: t }: Proposal): string | null {
  switch (t.kind) {
    case "card":
      return [cardId, t.kind, t.field].join("/");
    case "earnRate":
      return [cardId, t.kind, t.category, t.field].join("/");
    case "credit":
      return [cardId, t.kind, t.creditId, t.field].join("/");
    case "other":
      return null;
  }
}

export function planApply(input: unknown, cards: Card[], options: ApplyOptions = {}): ApplyPlan {
  const { today = new Date(), fileName, others = [], answered = false, dryRun = false } = options;

  const check = validateProposal(input, cards, fileName);
  if (!check.ok) return { kind: "refuse", reasons: check.errors };
  const p = check.proposal;
  if (!isOpen(p)) return { kind: "refuse", reasons: [`This proposal is already ${p.status}.`] };
  if (p.test && !dryRun) return { kind: "refuse", reasons: ["This is a test proposal, never applied."] };

  if (proposalTiming(p, today) === "upcoming") return { kind: "wait", until: p.effectiveDate! };

  const { target } = p;
  const needsNewCreditId =
    target.kind === "credit" && (target.field === "amount" || target.field === "period");

  const questions: string[] = [];
  if (target.kind === "other") questions.push("No field holds this change. How should it be modelled?");
  if (p.unmodelled !== undefined) {
    questions.push("The card data cannot express part of this change. How should that part be handled?");
  }
  if (p.effectiveDate === null) questions.push("The effective date is not known. Is the change in force now?");
  // Carry-over rules keep the same period or add periods up into a year.
  if (target.kind === "credit" && target.field === "period" && p.newValue !== "annual") {
    questions.push("Carry-over rules can only move records into a yearly credit. How should these be moved?");
  }
  if (questions.length > 0 && !answered) return { kind: "ask", questions };

  return {
    kind: "ready",
    proposal: p,
    needsNewCreditId,
    overlaps: overlapping(p, others).map((o) => o.id),
  };
}

/**
 * The dated entry for data/benefit-history.ts, and where it goes: under the
 * credit (its new id, when it got one) in BENEFIT_HISTORY, else under the
 * card in CARD_HISTORY. `change` is the plain sentence cardholders read.
 */
export function historyEntry(
  p: Proposal,
  change: string,
  today = new Date(),
  newCreditId?: string,
): { list: "BENEFIT_HISTORY" | "CARD_HISTORY"; key: string; entry: BenefitChange } {
  if (change.trim() === "" || /[\u2013\u2014\n]/.test(change)) {
    throw new Error("The change must be one plain sentence with no dashes.");
  }
  const creditId = newCreditId ?? (p.target.kind === "credit" ? p.target.creditId : null);
  return {
    list: creditId ? "BENEFIT_HISTORY" : "CARD_HISTORY",
    key: creditId ?? p.cardId,
    entry: {
      date: localDate(today),
      change,
      from: p.oldValue,
      to: p.newValue,
      ...(p.effectiveDate ? { effectiveDate: p.effectiveDate } : {}),
      sources: p.sources.map((s) => ({ ...s })),
    },
  };
}

export function markApplied(p: Proposal, today = new Date()): Proposal {
  if (!isOpen(p)) throw new Error(`This proposal is already ${p.status}.`);
  return { ...p, status: "applied", decidedAt: localDate(today) };
}

/**
 * A rejected copy. Takes the raw file, because a proposal that no longer
 * matches its card fails validation while open and is the one most likely
 * to be rejected. Anything else wrong with the file still refuses.
 */
export function markRejected(
  input: unknown,
  reason: string,
  cards: Card[],
  today = new Date(),
): { ok: true; proposal: Proposal } | { ok: false; errors: string[] } {
  const p = input as Proposal;
  if (input && typeof input === "object" && (p.status === "applied" || p.status === "rejected")) {
    return { ok: false, errors: [`This proposal is already ${p.status}.`] };
  }
  if (!input || typeof input !== "object") return validateProposal(input, cards) as { ok: false; errors: string[] };
  return validateProposal(
    { ...p, status: "rejected", decidedAt: localDate(today), rejectedReason: reason },
    cards,
  );
}

/** How a proposal is written to its file, so a status change is a small diff. */
export const proposalText = (p: Proposal) => `${JSON.stringify(p, null, 2)}\n`;
