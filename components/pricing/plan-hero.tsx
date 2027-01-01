"use client";

import { useState } from "react";
import { CheckIcon } from "@phosphor-icons/react";
import type { Card } from "@/data/types";
import { PAYMENTS_LIVE, PREMIUM_PRICE_MONTHLY, PREMIUM_PRICE_YEARLY, type BillingInterval } from "@/lib/plan";
import { usd, usdExact } from "@/lib/format";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { cn } from "@/lib/cn";
import { PlanCta } from "@/components/landing/plan-cta";
import { CardRack } from "@/components/pricing/card-rack";

const INTERVALS: { id: BillingInterval; label: string }[] = [
  { id: "year", label: "Yearly" },
  { id: "month", label: "Monthly" },
];

const FREE = ["The full Tracker", "Every calculator", "Compare any cards in the catalog"];
const PREMIUM = [
  "Unlimited cards",
  "Auto-fill for credits you always use",
  "Notes on any credit",
  "Everything in Free",
  "Cancel whenever you like",
];

/**
 * The two plans, drawn as what they hold: one card on Free, a rack of them
 * on Premium. Premium is one panel with a yearly or monthly choice, not two
 * panels with the same list, so the page compares plans and not prices.
 */
export function PlanHero({ cards }: { cards: Card[] }) {
  const [interval, setInterval] = useState<BillingInterval>("year");
  const yearly = interval === "year";
  const roving = useRovingFocus(
    INTERVALS.length,
    INTERVALS.findIndex((i) => i.id === interval),
    (i) => setInterval(INTERVALS[i].id),
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,15fr)_minmax(0,7fr)]">
      {/* Premium first, on phones too: it is what the page is about. */}
      <div className="flex flex-col rounded-widget border border-muted bg-surface p-6 sm:p-7">
        <CardRack cards={cards} label={`A Premium wallet: ${cards.length} cards, with room for more`} />
        <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 className="font-display text-[22px] leading-tight">
            Premium
            {!PAYMENTS_LIVE && <span className="ml-2 text-[13px] text-muted">Opens after launch</span>}
          </h2>
          <div
            role="radiogroup"
            aria-label="Billing period"
            onKeyDown={roving.onKeyDown}
            className="flex gap-1 rounded-inner border border-line bg-bg p-1"
          >
            {INTERVALS.map((option, i) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={interval === option.id}
                onClick={() => setInterval(option.id)}
                {...roving.itemProps(i)}
                className={cn(
                  "relative h-8 rounded-control px-3.5 text-[13px] font-medium pointer-coarse:h-11",
                  "transition-[background-color,color,transform] duration-[var(--cd-dur-hover)] ease-out active:scale-[0.97]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  interval === option.id ? "bg-ink text-bg" : "text-muted hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-1 gap-x-10 gap-y-7 md:grid-cols-2">
          <div className="flex flex-col">
            <p className="font-display text-[64px] leading-none tracking-[-0.04em] sm:text-[76px]">
              {usd(yearly ? PREMIUM_PRICE_YEARLY : PREMIUM_PRICE_MONTHLY)}
              <span className="ml-2.5 font-sans text-[15px] font-normal tracking-normal text-muted">
                {yearly ? "a year" : "a month"}
              </span>
            </p>
            {/* Two lines kept either way, so switching moves nothing. */}
            <p className="mt-4 mb-6 min-h-[2lh] max-w-[34ch] text-sm leading-relaxed text-muted" aria-live="polite">
              {yearly
                ? `Two months free. Works out to ${usdExact(PREMIUM_PRICE_YEARLY / 12)} a month, paid once a year.`
                : `${usd(PREMIUM_PRICE_MONTHLY * 12)} over a year. Paying yearly is ${usd(PREMIUM_PRICE_MONTHLY * 12 - PREMIUM_PRICE_YEARLY)} less.`}
            </p>
            <div className="mt-auto">
              <PlanCta plan={interval} primary />
            </div>
          </div>
          <ul className="space-y-3 self-end border-t border-line pt-5 text-[15px] md:border-t-0 md:pt-0">
            {PREMIUM.map((p, i) => (
              <li key={p} className={cn("flex items-start gap-3", i > 2 && "text-muted")}>
                <CheckIcon size={16} weight="bold" aria-hidden className="mt-[3px] shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col rounded-widget border border-line p-6 sm:p-7">
        <CardRack cards={cards.slice(0, 1)} label="A Free wallet: one card" />
        <h2 className="mt-7 font-display text-[22px] leading-tight">Free</h2>
        <p className="mt-4 font-display text-[44px] leading-none tracking-[-0.04em]">$0</p>
        <p className="mt-3 text-sm leading-relaxed text-muted">One saved card, for as long as you like.</p>
        <ul className="mt-6 mb-8 space-y-2.5 border-t border-line pt-5 text-[15px] text-muted">
          {FREE.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <div className="mt-auto">
          <PlanCta plan="free" />
        </div>
      </div>
    </div>
  );
}
