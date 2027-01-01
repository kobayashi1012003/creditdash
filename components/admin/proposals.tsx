import { ArrowSquareOutIcon, CaretDownIcon } from "@phosphor-icons/react";
import { CARDS } from "@/data/cards.seed";
import { PROPOSAL_FILES } from "@/data/proposals.generated";
import type { Card } from "@/data/types";
import { CATEGORY_LABELS } from "@/lib/categories";
import { cn } from "@/lib/cn";
import { longDate, money } from "@/lib/format";
import { overlapping } from "@/lib/proposal-actions";
import {
  isOpen,
  proposalTiming,
  validateProposal,
  type Proposal,
  type ProposalTarget,
  type ProposalValue,
} from "@/lib/proposals";
import { RememberedDetails } from "@/components/ui/remembered-details";
import { Widget } from "@/components/ui/widget";

/**
 * Proposed changes to the catalog, from data/proposals/. Read-only: approving
 * one is an edit to the card's data, made in the code (CLAUDE.md, "Proposed
 * card changes"). Everything a file says is rendered as text, and only after
 * it has passed validation; one that fails shows its problems instead. This
 * page is where a bad file is reported: it never stops a build.
 * Applied and rejected ones stay as a record, folded away.
 */
export function Proposals() {
  const checked = PROPOSAL_FILES.map(({ file, data }) => ({
    file,
    check: validateProposal(data, CARDS, file),
  }));

  const valid = checked.flatMap(({ check }) => (check.ok ? [check.proposal] : []));
  const open = checked.filter(({ check }) => !check.ok || isOpen(check.proposal));
  const past = valid
    .filter((p) => !isOpen(p))
    .sort((a, b) => b.decidedAt!.localeCompare(a.decidedAt!));

  return (
    <Widget title="Proposed changes">
      {open.length === 0 ? (
        <p className="text-[15px] text-muted">No open proposals.</p>
      ) : (
        <ul className="divide-y divide-line">
          {open.map(({ file, check }) => (
            <li key={file} className="py-5 first:pt-0 last:pb-0">
              {check.ok ? (
                <Entry proposal={check.proposal} overlaps={overlapping(check.proposal, valid)} />
              ) : (
                <Invalid file={file} errors={check.errors} />
              )}
            </li>
          ))}
        </ul>
      )}
      {past.length > 0 && (
        <RememberedDetails
          id="past-proposals"
          className="group mt-5 border-t border-line pt-4"
          summary={
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-control text-sm text-muted transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink [&::-webkit-details-marker]:hidden">
              Past proposals ({past.length})
              <CaretDownIcon
                size={12}
                aria-hidden
                className="transition-transform duration-[var(--cd-dur-menu)] ease-out group-open:rotate-180"
              />
            </summary>
          }
        >
          <ul className="mt-4 divide-y divide-line">
            {past.map((p) => (
              <li key={p.id} className="py-5 first:pt-0 last:pb-0">
                <Entry proposal={p} overlaps={[]} />
              </li>
            ))}
          </ul>
        </RememberedDetails>
      )}
    </Widget>
  );
}

const LABELS: Record<Proposal["label"], string> = {
  "issuer-confirmed": "Issuer-confirmed",
  reported: "Reported",
};

const STATUSES: Record<Proposal["status"], string> = {
  pending: "Pending",
  "needs-review": "Needs review",
  applied: "Applied",
  rejected: "Rejected",
};

function Entry({ proposal: p, overlaps }: { proposal: Proposal; overlaps: Proposal[] }) {
  const card = CARDS.find((c) => c.id === p.cardId)!;
  const timing = proposalTiming(p);

  return (
    <article className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="text-[15px] font-medium">
          {card.name}: {targetName(card, p.target)}
        </h3>
        <ul className="flex flex-wrap gap-1.5">
          {p.test && <Tag strong>Test, not real</Tag>}
          <Tag>{STATUSES[p.status]}</Tag>
          <Tag>{LABELS[p.label]}</Tag>
          {timing && <Tag>{timing === "upcoming" ? "Upcoming" : "Due now"}</Tag>}
        </ul>
      </div>

      {overlaps.length > 0 && (
        <p className="font-medium break-words">
          Also changed by {overlaps.map((o) => o.id).join(", ")}. Applying one makes the other out of date.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        <Fact name="Old value">{valueText(p.target, p.oldValue)}</Fact>
        <Fact name="New value" strong>{valueText(p.target, p.newValue)}</Fact>
        <Fact name="Takes effect">{p.effectiveDate ? longDate(p.effectiveDate) : "Not known"}</Fact>
        <Fact name="Proposed">{longDate(p.createdAt)}</Fact>
        {p.decidedAt && <Fact name={STATUSES[p.status]}>{longDate(p.decidedAt)}</Fact>}
        {p.rejectedReason && (
          <div className="col-span-full min-w-0">
            <dt className="text-[12px] text-muted">Why it was rejected</dt>
            <dd className="mt-0.5 max-w-[64ch] leading-relaxed break-words">{p.rejectedReason}</dd>
          </div>
        )}
        <div className="col-span-full min-w-0">
          <dt className="text-[12px] text-muted">Sources</dt>
          {p.sources.map((s, i) => (
            <dd key={i} className="mt-0.5 break-words">
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer noopener"
                className="rounded-control underline decoration-line underline-offset-4 transition-[text-decoration-color] duration-[var(--cd-dur-hover)] ease-out hover:decoration-current"
              >
                {s.outlet}
                <ArrowSquareOutIcon size={13} aria-hidden className="ml-1 inline" />
                <span className="sr-only">, opens in a new tab</span>
              </a>{" "}
              <span className="text-muted">{new URL(s.url).hostname}</span>
            </dd>
          ))}
        </div>
        {p.unmodelled && (
          <div className="col-span-full min-w-0">
            <dt className="text-[12px] text-muted">What our card data cannot show</dt>
            <dd className="mt-0.5 max-w-[64ch] leading-relaxed break-words">{p.unmodelled}</dd>
          </div>
        )}
      </dl>

      <p className="text-[12px] break-all text-muted">{p.id}</p>
    </article>
  );
}

function Invalid({ file, errors }: { file: string; errors: string[] }) {
  return (
    <div className="space-y-2 text-sm">
      <p className="text-[15px] font-medium break-all">{file} cannot be shown</p>
      <ul className="list-disc space-y-1 pl-5 text-muted">
        {errors.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

function Tag({ strong, children }: { strong?: boolean; children: string }) {
  return (
    <li
      className={cn(
        "rounded-control border px-2 py-0.5 text-[12px]",
        strong ? "border-ink font-medium text-ink" : "border-line text-muted",
      )}
    >
      {children}
    </li>
  );
}

function Fact({ name, strong, children }: { name: string; strong?: boolean; children: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{name}</dt>
      <dd className={cn("mt-0.5 break-words", strong && "font-medium")}>{children}</dd>
    </div>
  );
}

const FIELD_NAMES = {
  annualFee: "annual fee",
  firstYearFee: "first year fee",
  foreignTransactionFee: "foreign transaction fee",
  loungeAccess: "lounge access",
  multiplier: "earn rate",
  cap: "spending cap",
  name: "name",
  amount: "amount per period",
  period: "period",
  notes: "conditions",
  endsOn: "end date",
};

function targetName(card: Card, target: ProposalTarget): string {
  switch (target.kind) {
    case "card":
      return FIELD_NAMES[target.field];
    case "earnRate":
      return `${CATEGORY_LABELS[target.category] ?? target.category} ${FIELD_NAMES[target.field]}`;
    case "credit": {
      // An applied change may have moved the credit to a new id.
      const name = card.credits.find((c) => c.id === target.creditId)?.name ?? target.creditId;
      return `${name}, ${FIELD_NAMES[target.field]}`;
    }
    case "other":
      return "something we do not record yet";
  }
}

function valueText(target: ProposalTarget, value: ProposalValue): string {
  if (value === null) return target.kind === "earnRate" ? "No cap" : "Not set";
  if (target.kind === "other") return String(value);
  if (target.field === "endsOn") return longDate(String(value));
  if (typeof value === "string") return value;
  if (target.field === "multiplier") return `${value}x`;
  if (target.field === "foreignTransactionFee") return `${value}%`;
  return money(value);
}
