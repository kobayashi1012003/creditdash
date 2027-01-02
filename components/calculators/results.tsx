"use client";

import { MinusIcon, PlusIcon } from "@phosphor-icons/react";
import type { CreditPeriod, Program } from "@/data/types";
import { PROGRAM_LABELS } from "@/data/programs";
import type { awardVsCash, cardWorth, SpendRow, spendWorth } from "@/lib/calculators/engine";
import { CATEGORY_LABELS } from "@/lib/categories";
import { cents, friendlyMoney, money, percent, pts, usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { EarnChip } from "@/components/ui/earn-chip";
import { NumberField, Verdict } from "@/components/calculators/fields";

/**
 * The calculators' answers and rows, with no tie to anyone's data, so the
 * Features page's demo draws the very same ones (owner, 1 January 2027).
 * Keep `lib/data` out of this file: it would put the data layer in the
 * marketing pages' JavaScript.
 */

/** "$10 a month". */
export const RENEWS: Record<CreditPeriod, string> = {
  monthly: "a month",
  quarterly: "a quarter",
  semiannual: "every six months",
  annual: "a year",
};

/** The unit the stepper counts in: "6 of 12 months". */
export const UNIT: Record<CreditPeriod, [string, string]> = {
  monthly: ["month", "months"],
  quarterly: ["quarter", "quarters"],
  semiannual: ["half-year", "half-years"],
  annual: ["year", "years"],
};

export type Unit = [one: string, many: string];

const VERDICT_TITLE = {
  "use-points": "Use points",
  "pay-cash": "Pay cash",
  "close-call": "Close call",
} as const;

export function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function AwardResult({
  result,
  program,
  cpp,
}: {
  result: ReturnType<typeof awardVsCash>;
  program: Program;
  cpp: number;
}) {
  if (result.kind === "empty") {
    return (
      <Verdict title="Points or cash?">
        Enter the cash price and the points the same booking costs.
      </Verdict>
    );
  }

  if (result.kind === "fees-exceed") {
    return (
      <Verdict title="Pay cash">The award costs more in fees than the ticket.</Verdict>
    );
  }

  const ahead = result.difference >= 0;
  return (
    <Verdict title={VERDICT_TITLE[result.verdict]}>
      <p>
        You&apos;re getting{" "}
        <span className="font-medium text-ink tabular-nums">
          {cents(result.centsPerPoint)}
        </span>{" "}
        per point. {PROGRAM_LABELS[program]} points are worth {cents(cpp)} to you.
      </p>
      <dl className="mt-3 divide-y divide-line text-[13px]">
        <div className="flex justify-between gap-4 py-1.5">
          <dt>Cash you keep by using points</dt>
          <dd className="tabular-nums text-ink">{money(round2(result.cashSaved))}</dd>
        </div>
        <div className="flex justify-between gap-4 py-1.5">
          <dt>What those points are worth</dt>
          <dd className="tabular-nums text-ink">{money(round2(result.pointsValue))}</dd>
        </div>
        <div className="flex justify-between gap-4 py-1.5">
          <dt>{ahead ? "Points come out ahead by" : "Cash comes out ahead by"}</dt>
          <dd className="tabular-nums font-medium text-ink">
            {money(round2(Math.abs(result.difference)))}
          </dd>
        </div>
      </dl>
    </Verdict>
  );
}

export function WorthSummary({
  result,
  unused,
}: {
  result: ReturnType<typeof cardWorth>;
  unused: string[];
}) {
  if (result.verdict === "no-fee") {
    return (
      <Verdict title="No annual fee">
        Every benefit is a bonus. {result.total > 0 && <>You&apos;d get {friendlyMoney(result.total)} a year.</>}
      </Verdict>
    );
  }

  const title =
    result.verdict === "pays" ? (
      <>Pays for itself, plus {friendlyMoney(result.net)}</>
    ) : (
      <>Falls {friendlyMoney(-result.net)} short</>
    );

  return (
    <Verdict title={title}>
      <FeeBar total={result.total} fee={result.annualFee} />
      <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-[13px]">
        <span>
          {friendlyMoney(result.total)} against the {usd(result.annualFee)} fee
        </span>
        <span className="tabular-nums text-ink">
          {percent(result.covered ?? 0)} of fee covered
        </span>
      </p>
      {/* Perks paid for in the fee but left on the table. Elite nights and
          lounge visits have no dollar figure, so the fee sum cannot show
          them; naming them is how an unused perk counts against the card. */}
      {unused.length > 0 && (
        <p className="mt-2 text-[13px] leading-snug">
          <span className="text-muted">Unused: </span>
          {unused.join(", ")}
        </p>
      )}
    </Verdict>
  );
}

/**
 * Value used against the fee. The scale stretches past the fee when the
 * card more than pays for itself, so the fee line moves left rather than
 * the bar overflowing. Both move by transform only.
 */
function FeeBar({ total, fee }: { total: number; fee: number }) {
  const scale = Math.max(total, fee);
  const fill = scale > 0 ? total / scale : 0;
  const line = scale > 0 ? (fee / scale) * 100 : 100;
  const covered = total >= fee;

  return (
    <div
      role="img"
      aria-label={`${Math.round((total / fee) * 100)} percent of the annual fee covered`}
      className="relative mt-3 h-2.5 w-full overflow-x-clip"
    >
      <div className="absolute inset-0 overflow-hidden rounded-pill bg-panel">
        <div
          className={cn(
            "h-full origin-left rounded-pill transition-transform duration-[var(--cd-dur-panel)] ease-out",
            covered ? "bg-[var(--cd-mint-ink)]" : "bg-ink",
          )}
          style={{ transform: `scaleX(${total > 0 ? Math.max(0.02, fill) : 0})` }}
        />
      </div>
      {/* The fee line. A full-width layer translated, because a transform
          percentage is of the element's own width. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-[-3px] left-0 w-full transition-transform duration-[var(--cd-dur-panel)] ease-out"
        style={{ transform: `translateX(${line}%)` }}
      >
        <div className="h-full w-0.5 -translate-x-1/2 rounded-pill bg-ink" />
      </div>
    </div>
  );
}

/**
 * How many used, from none to all, with the answers most people give.
 * Periods of a credit, or a perk's nights, visits or certificates.
 */
export function CountStepper({
  name,
  unit,
  count,
  value,
  onValue,
}: {
  name: string;
  unit: Unit;
  count: number;
  value: number;
  onValue: (v: number) => void;
}) {
  const [one, many] = unit;
  const shown = Math.min(value, count);
  // "Half" of one certificate is "None" again, so it only shows from two.
  const quick = [
    { label: "None", to: 0 },
    ...(count >= 2 ? [{ label: "Half", to: Math.floor(count / 2) }] : []),
    { label: "All", to: count },
  ];

  const step =
    "grid size-8 place-items-center rounded-control border border-line bg-surface text-ink transition-[border-color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-2" role="group" aria-label={`${name}, ${many} used`}>
        <button
          type="button"
          className={step}
          disabled={shown <= 0}
          onClick={() => onValue(Math.max(0, Math.ceil(shown) - 1))}
          aria-label={`One ${one} fewer`}
        >
          <MinusIcon size={14} />
        </button>
        <span className="min-w-[7.5rem] text-center text-[13px] tabular-nums" aria-live="polite">
          {formatCount(shown)} of {count} {count === 1 ? one : many}
        </span>
        <button
          type="button"
          className={step}
          disabled={shown >= count}
          onClick={() => onValue(Math.min(count, Math.floor(shown) + 1))}
          aria-label={`One ${one} more`}
        >
          <PlusIcon size={14} />
        </button>
      </div>
      <div className="flex gap-1">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            aria-pressed={shown === q.to}
            aria-label={`${q.label}: ${q.to} of ${count} ${many} for ${name}`}
            onClick={() => onValue(q.to)}
            className={cn(
              "h-8 rounded-control px-2.5 text-[13px] transition-[background-color,color,border-color,transform] duration-[var(--cd-dur-press)] ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              shown === q.to
                ? "bg-ink font-medium text-bg"
                : "border border-line text-muted hover:border-muted hover:text-ink",
            )}
          >
            {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** "6", or "4.5" when the Tracker recorded part of a period. */
export function formatCount(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function SpendResult({ result, cash }: { result: ReturnType<typeof spendWorth>; cash: boolean }) {
  if (result.totalSpend === 0) {
    return (
      <Verdict title="What will this spending earn?">
        Type what you expect to spend in any category. The total updates as you type.
      </Verdict>
    );
  }

  const points = Math.round(result.points);
  return (
    <Verdict
      title={
        cash ? (
          <>{friendlyMoney(result.value)} cash back</>
        ) : (
          <>
            {pts(points)} points, worth about{" "}
            {friendlyMoney(result.value)}
          </>
        )
      }
    >
      {result.effectiveReturn !== null && (
        <p>{percent(result.effectiveReturn)} back on everything you entered.</p>
      )}
    </Verdict>
  );
}

export function SpendField({
  row,
  cash,
  value,
  onValue,
}: {
  row: SpendRow;
  cash: boolean;
  value: number | null;
  onValue: (v: number | null) => void;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-start gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 pt-0.5">
        <EarnChip category={row.category} multiplier={row.rate.multiplier} percent={cash} />
        {row.rate.notes && (
          <p className="mt-1.5 text-[12px] leading-snug text-muted">{row.rate.notes}</p>
        )}
        {row.rate.boost && (
          <p className="mt-0.5 text-[12px] leading-snug text-muted">
            {row.rate.boost.multiplier}
            {cash ? "%" : "x"} {row.rate.boost.where}, not counted here
          </p>
        )}
        {row.capReached && (
          <p className="mt-0.5 text-[12px] font-medium leading-snug text-ink">
            Cap reached. Extra spend earns {row.overflowRate}
            {cash ? "%" : "x"}.
          </p>
        )}
      </div>
      {/* The points line is always there, so typing never moves the
          fields below it. */}
      <div>
        <NumberField
          kind="money"
          label={CATEGORY_LABELS[row.category]}
          labelHidden={`${CATEGORY_LABELS[row.category]} spend, earns ${row.rate.multiplier}${cash ? "%" : "x"}`}
          value={value}
          onValue={onValue}
          inputClassName="text-right"
        />
        <p
          className={cn(
            "mt-1 text-right text-[12px] tabular-nums",
            row.spend > 0 ? "text-ink" : "text-muted",
          )}
        >
          {cash ? `${friendlyMoney(row.points / 100)} back` : `${pts(Math.round(row.points))} points`}
        </p>
      </div>
    </li>
  );
}
