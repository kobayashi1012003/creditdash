"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import type { Card } from "@/data/types";
import { rateText } from "@/data/programs";
import { getCardsById } from "@/lib/catalog";
import { centsPerPoint, multiplierFor, rateFor } from "@/lib/calculators/engine";
import { cardAnnualCreditValue } from "@/lib/credits";
import { DEFAULT_VALUATION_MAP } from "@/lib/valuations";
import type { Category } from "@/lib/categories";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";

/**
 * Compare at work, for the Features page (owner, 30 November 2026): three
 * cards side by side, the rows filling in one by one with each row's
 * winner marked, then the third card swapped for another and the winners
 * worked out again. Winners are decided on value at CreditDash's default
 * point values, as Compare decides them. Pauses off screen; still under
 * reduced motion.
 */

const SETS = [
  ["amex-gold", "csr", "venture-x"],
  ["amex-gold", "csr", "amex-platinum"],
];

type Row = {
  label: string;
  text: (c: Card) => string;
  /** Higher wins; absent: no winner marked. */
  score?: (c: Card) => number;
};

const earn = (category: Category, label: string): Row => ({
  label,
  text: (c) => rateText(c.program, multiplierFor(rateFor(c, category))),
  score: (c) => multiplierFor(rateFor(c, category)) * centsPerPoint(c.program, DEFAULT_VALUATION_MAP),
});

const ROWS: Row[] = [
  { label: "Annual fee", text: (c) => usd(c.annualFee) },
  earn("dining", "Dining"),
  earn("groceries", "Groceries"),
  earn("flights", "Flights"),
  earn("hotels", "Hotels"),
  {
    label: "Credits a year",
    text: (c) => usd(cardAnnualCreditValue(c)),
    score: (c) => cardAnnualCreditValue(c),
  },
];

const ROW_MS = 380;
const MARK_MS = 500;
const HOLD_MS = 2600;
const SWAP_MS = 700;

export function CompareDemo() {
  const reduceMotion = useReducedMotion();
  const [set, setSet] = useState(0);
  const [shown, setShown] = useState(reduceMotion ? ROWS.length : 0);
  const [marked, setMarked] = useState(Boolean(reduceMotion));
  const [swapping, setSwapping] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduceMotion) return;
    let cancelled = false;
    let timer = 0;
    let visible = false;
    const wait = (ms: number) =>
      new Promise<void>((r) => {
        timer = window.setTimeout(r, ms);
      });
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    }, { threshold: 0.35 });
    if (ref.current) io.observe(ref.current);

    (async () => {
      let s = 0;
      while (!cancelled) {
        while (!cancelled && (!visible || document.hidden)) await wait(300);
        // Rows fill in, then every winner is marked at once.
        for (let i = 1; i <= ROWS.length && !cancelled; i++) {
          setShown(i);
          await wait(ROW_MS);
        }
        await wait(MARK_MS);
        if (cancelled) return;
        setMarked(true);
        await wait(HOLD_MS);
        if (cancelled) return;
        // Swap the third card; the values change under it and the winners
        // are worked out again.
        setMarked(false);
        setSwapping(true);
        await wait(SWAP_MS / 2);
        s = (s + 1) % SETS.length;
        setSet(s);
        setSwapping(false);
        await wait(SWAP_MS);
        if (cancelled) return;
        setMarked(true);
        await wait(HOLD_MS);
        if (cancelled) return;
        setMarked(false);
        setShown(0);
        await wait(600);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, [reduceMotion]);

  const cards = getCardsById(SETS[set]);
  const grid = "grid grid-cols-[minmax(0,4.75rem)_repeat(3,minmax(0,1fr))] gap-x-3 sm:grid-cols-[minmax(0,6.5rem)_repeat(3,minmax(0,1fr))] sm:gap-x-5";

  return (
    <div
      ref={ref}
      aria-label="Sample comparison of three cards"
      role="img"
      className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-6"
    >
      <div className={grid}>
        <span />
        {cards.map((card, i) => (
          <div
            key={i}
            className={cn(
              "min-w-0 transition-[opacity,transform] duration-[var(--cd-dur-panel)] ease-out",
              i === 2 && swapping && "translate-y-1 opacity-0",
            )}
          >
            <CardFace card={card} sizes="(max-width: 640px) 80px, 140px" />
            <p className="mt-2 truncate text-[13px] font-medium">{card.name}</p>
          </div>
        ))}
      </div>

      <dl className="mt-4">
        {ROWS.map((row, r) => {
          const scores = row.score ? cards.map(row.score) : null;
          const best = scores ? Math.max(...scores) : null;
          return (
            <div
              key={row.label}
              className={cn(
                grid,
                "items-baseline border-t border-line py-2.5 text-[13px] sm:text-[14px]",
                "transition-[opacity,transform] duration-[var(--cd-dur-menu)] ease-out",
                r < shown ? "opacity-100" : "translate-y-1 opacity-0",
              )}
            >
              <dt className="truncate text-muted">{row.label}</dt>
              {cards.map((card, i) => {
                const wins = marked && scores !== null && best !== null && best > 0 && scores[i] === best;
                return (
                  <dd
                    key={i}
                    className={cn(
                      "min-w-0 truncate tabular-nums transition-[opacity,color] duration-[var(--cd-dur-hover)] ease-out",
                      i === 2 && swapping && "opacity-0",
                      wins ? "font-semibold text-ink" : "text-muted",
                    )}
                  >
                    {row.text(card)}
                    <span
                      aria-hidden
                      className={cn(
                        "ml-1.5 inline-block size-1.5 rounded-pill bg-ink align-middle transition-[opacity,transform] duration-[var(--cd-dur-pop)] ease-out",
                        wins ? "scale-100 opacity-100" : "scale-[0.6] opacity-0",
                      )}
                    />
                  </dd>
                );
              })}
            </div>
          );
        })}
      </dl>
    </div>
  );
}
