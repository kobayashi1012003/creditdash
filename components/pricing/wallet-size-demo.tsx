"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import type { Card } from "@/data/types";
import { CardFace } from "@/components/ui/card-face";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Segmented } from "@/components/ui/segmented";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";

/** A card and what its credits come to, worked out on the server. */
export type WalletRow = { card: Card; label: string; credits: number; yearly: number };

const PLANS = ["Free", "Premium"] as const;
const total = (rows: WalletRow[]) => rows.reduce((sum, r) => sum + r.yearly, 0);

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

  useEffect(() => {
    if (!seen) return;
    const timer = window.setTimeout(() => setToured(true), 1100);
    return () => window.clearTimeout(timer);
  }, [seen]);

  const tracked = premium ? rows : rows.slice(0, 1);
  const places = String(total(rows)).length;

  return (
    <div
      ref={ref}
      className="grid grid-cols-1 gap-4 rounded-widget bg-panel p-4 sm:p-7 lg:grid-cols-[minmax(0,10fr)_minmax(0,13fr)] lg:gap-7"
    >
      <div className="flex flex-col p-2 sm:p-0">
        <Segmented label="Show this wallet on" options={PLANS} selected={plan} onSelect={setChosen} className="w-fit bg-surface" />

        <div className="mt-10 lg:mt-auto">
          <p className="font-display text-[60px] leading-none tracking-[-0.04em] sm:text-[84px]">
            <RollingNumber value={total(tracked)} places={places} />
          </p>
          <p className="mt-4 text-[17px] leading-snug">in yearly credits on your Tracker</p>
          {/* Both lines share one cell and cross-fade, so nothing reflows
              while the figure rolls. */}
          <div className="mt-2 grid max-w-[38ch] text-sm leading-relaxed text-muted">
            {[rows.slice(0, 1), rows].map((set, i) => (
              <p
                key={PLANS[i]}
                aria-hidden={plan !== i}
                className={cn("[grid-area:1/1] transition-opacity duration-[var(--cd-dur-glide)] ease-out", plan !== i && "opacity-0")}
              >
                {set.reduce((sum, r) => sum + r.credits, 0)} credits across {set.length}{" "}
                {set.length === 1 ? "card" : "cards"}, each with its own reset date. The most they pay in a
                year if you use every one, before annual fees.
              </p>
            ))}
          </div>
        </div>
      </div>

      <ul className="divide-y divide-line rounded-widget border border-line bg-surface px-4 shadow-soft sm:px-5">
        {rows.map((row, i) => {
          const on = premium || i === 0;
          // Rows arrive one after another and leave in the reverse order.
          const glide = {
            transitionDelay: `${(premium ? i : rows.length - 1 - i) * 40}ms`,
          };
          const fade = "transition-opacity duration-[var(--cd-dur-glide)] ease-out";
          return (
            <li key={row.card.id} className="flex items-center gap-4 py-3">
              <div aria-hidden className={cn("w-16 shrink-0 sm:w-[76px]", fade, !on && "opacity-30")} style={glide}>
                <CardFace card={row.card} sizes="76px" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-[15px] leading-snug font-medium transition-colors duration-[var(--cd-dur-glide)] ease-out",
                    !on && "text-muted",
                  )}
                  style={glide}
                >
                  {row.label}
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  {row.credits} {row.credits === 1 ? "credit" : "credits"}
                </p>
              </div>
              <div className="grid shrink-0 items-center justify-items-end">
                <p
                  aria-hidden={!on}
                  className={cn("[grid-area:1/1] text-[15px] font-medium", fade, !on && "opacity-0")}
                  style={glide}
                >
                  {usd(row.yearly)}
                  <span className="sr-only"> a year</span>
                </p>
                {i > 0 && (
                  <p
                    aria-hidden={on}
                    className={cn("[grid-area:1/1] text-[13px] text-muted", fade, on && "opacity-0")}
                    style={glide}
                  >
                    <span className="max-sm:hidden">Needs </span>Premium
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
