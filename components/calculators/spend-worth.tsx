"use client";

import { useState } from "react";
import type { Card } from "@/data/types";
import { CARDS, getCard } from "@/data/cards.seed";
import { spendWorth } from "@/lib/calculators/engine";
import { setSpendInput, toSpend, useSpendInputs } from "@/lib/calculators/spend-store";
import { useValuation } from "@/lib/data";
import { isCashBack } from "@/data/programs";
import {
  CardSelect,
  NotAdvice,
} from "@/components/calculators/fields";
import { SpendField, SpendResult } from "@/components/calculators/results";
import { ValuationTag } from "@/components/points/valuation-tag";

/**
 * One card, one answer. No timeframe (owner, 3 November 2026): the amounts
 * are whatever spending someone has in mind, and the points follow. Caps
 * are yearly, so the engine reads the amounts as a year's spending.
 */
export function SpendWorthCalculator({ cards }: { cards: Card[] }) {
  const [cardId, setCardId] = useState(cards[0]?.id ?? CARDS[0].id);
  // The wallet's own copy first: it carries the cardholder's category picks.
  const card = cards.find((c) => c.id === cardId) ?? getCard(cardId) ?? cards[0] ?? CARDS[0];
  const cash = isCashBack(card.program);
  const inputs = useSpendInputs(card.id);
  const { cpp } = useValuation(card.program);
  const result = spendWorth(card, toSpend(inputs), "year", cpp);

  return (
    <div className="@container">
      <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @2xl:gap-8">
        <div className="space-y-4">
          <CardSelect label="Card" wallet={cards} value={card.id} onChange={setCardId} />
        </div>

        {/* On a narrow screen the answer sits above the fields and stays in
            view while they scroll; wide, it holds the right column. */}
        <div className="sticky top-0 z-10 -mx-1 bg-surface px-1 pb-1 @2xl:row-span-2 @2xl:top-4 @2xl:mx-0 @2xl:self-start @2xl:px-0">
          <SpendResult result={result} cash={cash} />
          <ValuationTag program={card.program} className="mt-2" />
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-3 text-[13px] text-muted">
            What you will spend on this card
          </legend>
          <ul className="divide-y divide-line">
            {result.rows.map((row) => (
              <SpendField
                key={row.category}
                row={row}
                cash={cash}
                value={inputs[row.category] ?? null}
                onValue={(v) => setSpendInput(card.id, row.category, v)}
              />
            ))}
          </ul>
        </fieldset>
      </div>

      <NotAdvice>Earn rates come from the card catalog. Check them with the issuer.</NotAdvice>
    </div>
  );
}
