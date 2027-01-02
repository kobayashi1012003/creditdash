"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Card } from "@/data/types";
import { CARDS } from "@/data/cards.seed";
import { rateText } from "@/data/programs";
import { centsPerPoint, multiplierFor, rateFor } from "@/lib/calculators/engine";
import { CATEGORY_LABELS, type Category } from "@/lib/categories";
import { cardAnnualCreditValue } from "@/lib/credits";
import { usd } from "@/lib/format";
import { DEFAULT_VALUATION_MAP } from "@/lib/valuations";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";
import { CategoryIcon } from "@/components/ui/category-icon";
import { CardPicker, GRID_THREE, Row } from "@/components/compare/compare-parts";

const ROWS: Category[] = ["dining", "groceries", "flights", "hotels"];
const BANKS = [...new Set(CARDS.map((c) => c.issuer))].sort();

/**
 * Compare, shortened: the page's own pickers, columns and rows (from
 * compare-parts.tsx), for its most asked-about lines. Nothing changes by
 * itself (owner, 1 January 2027); picking a card swaps that column and the
 * best value in each row is worked out again.
 */
export function CompareDemo({ cards: initial }: { cards: [Card, Card, Card] }) {
  const [cards, setCards] = useState<Card[]>(initial);

  return (
    <div className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-8">
      <div className={GRID_THREE}>
        {cards.map((card, i) => (
          <div key={i} className="min-w-0">
            <CardPicker
              tight
              label={`Card ${i + 1}`}
              value={card}
              banks={BANKS}
              all={CARDS}
              taken={cards.map((c) => c.id)}
              onPick={(id) => {
                const next = CARDS.find((c) => c.id === id);
                if (next) setCards((all) => all.map((c, at) => (at === i ? next : c)));
              }}
            />
          </div>
        ))}
      </div>

      <div className={cn(GRID_THREE, "mt-8")}>
        {cards.map((card, i) => (
          <div key={i} className="grid min-w-0 grid-cols-1 text-center">
            {/* Old and new share the column, so one leaves as the other lands. */}
            <AnimatePresence initial={false}>
              <motion.div
                key={card.id}
                className="[grid-area:1/1]"
                initial={{ opacity: 0, transform: "translateY(14px)" }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{ opacity: 0, transform: "translateY(-10px)" }}
                transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
              >
                <div className="mx-auto max-w-[260px] px-1">
                  <CardFace card={card} sizes="(max-width: 768px) 42vw, 260px" />
                </div>
                <p className="mt-5 font-display text-[16px] leading-tight tracking-[-0.025em] sm:text-[24px]">{card.name}</p>
                <p className="mt-1 text-[12px] text-muted sm:text-[14px]">{card.issuer}</p>
                <p className="mt-3 text-[13px] sm:text-[15px]">
                  {card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        ))}
      </div>

      <h3 className="mt-9 border-t border-line pt-7 font-display text-[26px] leading-tight tracking-[-0.03em]">Earning</h3>
      {ROWS.map((category) => (
        <Row
          key={category}
          soft
          three
          cards={cards}
          icon={<CategoryIcon category={category} size={18} />}
          score={(c) => multiplierFor(rateFor(c, category)) * centsPerPoint(c.program, DEFAULT_VALUATION_MAP)}
          render={(c) => {
            const rate = rateFor(c, category);
            return {
              value: rateText(c.program, multiplierFor(rate)),
              caption: CATEGORY_LABELS[category],
              note: rate.boost ? `${rate.boost.where}, ${rateText(c.program, rate.multiplier)} elsewhere` : null,
            };
          }}
        />
      ))}

      <h3 className="mt-6 border-t border-line pt-7 font-display text-[26px] leading-tight tracking-[-0.03em]">Credits</h3>
      <Row
        soft
        three
        cards={cards}
        score={(c) => cardAnnualCreditValue(c)}
        render={(c) => {
          const value = cardAnnualCreditValue(c);
          return { value: value === 0 ? "None" : usd(value), caption: "In credits a year" };
        }}
      />
    </div>
  );
}
