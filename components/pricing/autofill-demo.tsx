"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { Switch } from "@/components/ui/switch";
import { usd, usdExact } from "@/lib/format";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
/** Three of the Platinum's monthly credits. */
const ROWS = [
  { name: "Digital entertainment", amount: 25 },
  { name: "Uber Cash", amount: 15 },
  { name: "Walmart+", amount: 12.95 },
];
const MONTH_MS = 300;

/**
 * Auto-fill over a sample year: each month opens and its credits are marked,
 * striped with the lightning mark as the Tracker draws them. It plays once
 * when first seen; the switch clears it and plays it again.
 */
export function AutoFillDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const reduce = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const [played, setPlayed] = useState(0);
  const on = choice ?? seen;
  const filled = !on ? 0 : reduce ? 12 : played;

  useEffect(() => {
    if (!on || reduce || played >= 12) return;
    const timer = window.setTimeout(() => setPlayed((m) => m + 1), played === 0 ? 700 : MONTH_MS);
    return () => window.clearTimeout(timer);
  }, [on, reduce, played]);

  return (
    <div ref={ref} className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-5">
      <label className="flex cursor-pointer items-center justify-between gap-4 border-b border-line pb-4">
        <span>
          <span className="block font-display text-[20px] leading-tight">Amex Platinum</span>
          <span className="mt-1 block text-[13px] text-muted">
            {filled * ROWS.length} of {12 * ROWS.length} periods filled in for you
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2.5 text-[13px] font-medium">
          Auto-fill
          <Switch
            checked={on}
            onCheckedChange={(next) => {
              setPlayed(0);
              setChoice(next);
            }}
            className="data-unchecked:bg-slot dark:data-unchecked:bg-slot"
          />
        </span>
      </label>
      <ul className="mt-5 space-y-5">
        {ROWS.map((row) => (
          <li key={row.name}>
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <p className="text-[15px] font-medium">{row.name}</p>
              <p className="text-[13px] text-muted">
                {Number.isInteger(row.amount) ? usd(row.amount) : usdExact(row.amount)} a month
              </p>
            </div>
            <CheckmarkRow
              name={`${row.name}, sample`}
              period="monthly"
              used={MONTHS.map((_, i) => (i < filled ? row.amount : 0))}
              amount={row.amount}
              assumed={() => true}
              currentIndex={on ? Math.max(0, filled - 1) : -1}
              slotLabel={(i) => MONTHS[i]}
              caption={(i) => MONTHS[i].slice(0, 3)}
              fluid
              className="grid grid-cols-6 gap-x-1.5 gap-y-2.5 sm:grid-cols-12 sm:gap-x-1"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
