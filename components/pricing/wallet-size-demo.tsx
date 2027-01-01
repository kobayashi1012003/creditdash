"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import type { Card } from "@/data/types";
import { CardFace } from "@/components/ui/card-face";
import { CountUp } from "@/components/ui/count-up";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";

/** A card and what its credits come to, worked out on the server. */
export type WalletRow = { card: Card; label: string; credits: number; yearly: number };

const PLANS = ["Free", "Premium"] as const;
const count = (n: number) => String(Math.round(n));

/**
 * The same wallet on each plan. It opens as Free, one card counted, then
 * switches itself to Premium once it is in view, unless someone has already
 * chosen. Figures are the catalog's own.
 */
export function WalletSizeDemo({ rows }: { rows: WalletRow[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.45 });
  const [chosen, setChosen] = useState<number | null>(null);
  const [toured, setToured] = useState(false);
  const plan = chosen ?? (toured ? 1 : 0);
  const premium = plan === 1;
  const roving = useRovingFocus(PLANS.length, plan, setChosen);

  useEffect(() => {
    if (!seen) return;
    const timer = window.setTimeout(() => setToured(true), 1100);
    return () => window.clearTimeout(timer);
  }, [seen]);

  const tracked = premium ? rows : rows.slice(0, 1);
  const yearly = tracked.reduce((sum, r) => sum + r.yearly, 0);
  const credits = tracked.reduce((sum, r) => sum + r.credits, 0);

  return (
    <div
      ref={ref}
      className="grid grid-cols-1 gap-4 rounded-widget bg-panel p-4 sm:p-7 lg:grid-cols-[minmax(0,10fr)_minmax(0,13fr)] lg:gap-7"
    >
      <div className="flex flex-col p-2 sm:p-0">
        <div
          role="radiogroup"
          aria-label="Show this wallet on"
          onKeyDown={roving.onKeyDown}
          className="flex w-fit gap-1 rounded-inner border border-line bg-surface p-1"
        >
          {PLANS.map((name, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={plan === i}
              onClick={() => setChosen(i)}
              {...roving.itemProps(i)}
              className={cn(
                "h-8 rounded-control px-4 text-[13px] font-medium pointer-coarse:h-11",
                "transition-[background-color,color,transform] duration-[var(--cd-dur-hover)] ease-out active:scale-[0.97]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                plan === i ? "bg-ink text-bg" : "text-muted hover:text-ink",
              )}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="mt-10 lg:mt-auto">
          <p className="font-display text-[60px] leading-none tracking-[-0.04em] sm:text-[84px]">
            <CountUp value={yearly} format={usd} />
          </p>
          <p className="mt-4 text-[17px] leading-snug">in yearly credits on your Tracker</p>
          <p className="mt-2 max-w-[38ch] text-sm leading-relaxed text-muted">
            <CountUp value={credits} format={count} /> credits across {tracked.length}{" "}
            {tracked.length === 1 ? "card" : "cards"}, each with its own reset date. The most they pay
            in a year if you use every one, before annual fees.
          </p>
        </div>
      </div>

      <ul className="divide-y divide-line rounded-widget border border-line bg-surface px-4 shadow-soft sm:px-5">
        {rows.map((row, i) => {
          const on = premium || i === 0;
          return (
            <li key={row.card.id} className="flex items-center gap-4 py-3">
              <div
                aria-hidden
                className="w-16 shrink-0 transition-opacity duration-[var(--cd-dur-panel)] ease-out sm:w-[76px]"
                style={{ opacity: on ? 1 : 0.28, transitionDelay: premium ? `${i * 60}ms` : "0ms" }}
              >
                <CardFace card={row.card} sizes="76px" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "truncate text-[15px] font-medium transition-colors duration-[var(--cd-dur-panel)] ease-out",
                    !on && "text-muted",
                  )}
                >
                  {row.label}
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {row.credits} {row.credits === 1 ? "credit" : "credits"}
                </p>
              </div>
              <p className={cn("shrink-0 text-right text-[15px]", on ? "font-medium" : "text-[13px] text-muted")}>
                {on ? (
                  <>
                    {usd(row.yearly)}
                    <span className="sr-only"> a year</span>
                  </>
                ) : (
                  "Needs Premium"
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
