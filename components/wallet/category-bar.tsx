"use client";

import type { Card } from "@/data/types";
import { useRovingFocus } from "@/lib/use-roving-focus";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
} from "@/lib/categories";
import type { Ranked } from "@/lib/calculators/engine";
import { rateText } from "@/data/programs";
import { cn } from "@/lib/cn";
import { CategoryIcon } from "@/components/ui/category-icon";

/**
 * The category buttons. Shared by the landing hero and the Wallet, so the
 * thing the landing page demonstrates is literally the thing the app ships.
 */
export function CategoryBar({
  value,
  onChange,
  compact = false,
  even = false,
  disabled = false,
  className,
}: {
  value: Category | null;
  onChange: (next: Category | null) => void;
  compact?: boolean;
  /**
   * The Wallet's layout, sized by the `@container` around it: one row where
   * all eight fit, two rows of four where they nearly do, so "Everything
   * else" never wraps alone. Narrower than that they wrap as they fall.
   */
  even?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  // One tab stop, arrows choosing as they go, which is what makes this fast
  // from a keyboard: Tab in, arrow to "Gas", the answer is already showing.
  const { onKeyDown, itemProps } = useRovingFocus(
    CATEGORIES.length,
    value ? CATEGORIES.indexOf(value) : -1,
    (i) => onChange(CATEGORIES[i]),
  );

  return (
    <div
      role="radiogroup"
      aria-label="Spend category"
      onKeyDown={onKeyDown}
      className={cn("flex flex-wrap", compact ? "gap-1.5" : "gap-2", even && "@2xl:@max-[870px]:grid @2xl:@max-[870px]:grid-cols-4", className)}
    >
      {CATEGORIES.map((c, i) => {
        const selected = value === c;
        return (
          <button
            key={c}
            {...itemProps(i)}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            // Clicking the chosen category again clears it, so the wallet
            // can go back to showing every card at full strength.
            onClick={() => onChange(selected ? null : c)}
            // Monochrome (owner, 28 November 2026): the chosen category is
            // ink; the icon keeps the category's colour as a small hint.
            className={cn(
              "inline-flex items-center gap-1.5 rounded-control border font-medium",
              compact ? "px-3 py-1.5 text-[13px]" : "px-4 py-2 text-sm",
              even && "@2xl:justify-center @2xl:px-3",
              "transition-[background-color,border-color,color,transform]",
              "duration-[var(--cd-dur-press)] ease-out",
              "active:scale-[0.97]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              "disabled:pointer-events-none disabled:opacity-40",
              selected
                ? "border-ink bg-ink text-bg"
                : "border-line bg-surface text-muted hover:border-muted hover:text-ink",
            )}
          >
            <CategoryIcon
              category={c}
              size={compact ? 14 : 15}
              className="shrink-0"
              style={selected || c === "other" ? undefined : { color: `var(--cd-cat-${c}-ink)` }}
            />
            {CATEGORY_LABELS[c]}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The answer in words. A highlighted card on its own leaves the user to work
 * out why it won; this says it.
 */
export function AnswerLine({
  category,
  ranked,
  empty,
  live = true,
  className,
}: {
  category: Category | null;
  ranked: Ranked[] | null;
  /** Shown before a category is picked. Without it the line stays empty
   *  (and takes no room) until there is an answer. */
  empty?: string;
  /** Announce changes. Off while something other than the user is driving. */
  live?: boolean;
  className?: string;
}) {
  const top = ranked?.[0];

  return (
    <p
      aria-live={live ? "polite" : "off"}
      className={cn("text-[15px] leading-relaxed", className)}
    >
      {top && category ? (
        <>
          <span className="font-medium">{top.card.name}</span>
          <span className="text-muted">
            {" "}
            {/* Ranked by value, but the line states only the rate: cents
                per dollar is held back for now (owner, 28 October 2026). */}
            {top.boosted && top.rate.boost ? (
              // The boosted rate wins the ranking, so the anywhere rate
              // rides along as a short note rather than a disclaimer.
              <>
                earns {rateText(top.card.program, top.multiplier)} on{" "}
                {CATEGORY_LABELS[category].toLowerCase()} {top.rate.boost.where},{" "}
                {rateText(top.card.program, top.rate.multiplier)} elsewhere.
              </>
            ) : (
              <>
                earns {rateText(top.card.program, top.multiplier)} on{" "}
                {CATEGORY_LABELS[category].toLowerCase()}
                {top.rate.source === "rotating"
                  ? " this quarter, once activated."
                  : top.rate.source === "chosen"
                    ? ", your chosen category."
                    : "."}
              </>
            )}
          </span>
        </>
      ) : empty ? (
        <span className="text-muted">{empty}</span>
      ) : null}
    </p>
  );
}

export type { Card };
