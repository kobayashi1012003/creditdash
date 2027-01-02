"use client";

import { useState, type CSSProperties } from "react";
import type { Card } from "@/data/types";
import { rateText } from "@/data/programs";
import { rankCards } from "@/lib/calculators/engine";
import type { Category } from "@/lib/categories";
import { DEFAULT_VALUATION_MAP } from "@/lib/valuations";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";
import { AnswerLine, CategoryBar } from "@/components/wallet/category-bar";
import { CardChooser } from "@/components/landing/card-chooser";
import { useTour } from "@/components/features/use-tour";

const MIN_CARDS = 2;
const MAX_CARDS = 5;
/** With the sample cards, each step brings a different one to the front. */
const TOUR: Category[] = ["dining", "flights", "hotels", "gas"];
const TOUR_MS = 3800;

/** Each rank's width in the row, as a share of it, by how many cards there are. */
const WIDTHS: Record<number, number[]> = {
  2: [34, 30],
  3: [34, 30, 26],
  4: [34, 23, 20, 16.4],
  5: [34, 18, 15.5, 13, 11],
};
const GAP = 2.1;
const RATIO = 1.586;

/** Where a rank sits in the wide row: cards stand on one line, stepping down in size. */
function slotStyle(count: number, slot: number) {
  const widths = WIDTHS[count];
  const x = widths.slice(0, slot).reduce((sum, w) => sum + w + GAP, 0);
  return {
    "--dx": `${x}cqw`,
    "--dy": `${(widths[0] - widths[slot]) / RATIO}cqw`,
    "--ds": widths[slot] / widths[0],
  };
}

/**
 * The Wallet sorting itself: the cards stand in order for what is being
 * bought, and a new category glides each to its new place (`.deck*` in
 * globals.css). Ranked by value with the app's own engine. "Change cards"
 * swaps in any two to five from the catalog.
 */
export function WalletDeck({ cards: initial }: { cards: Card[] }) {
  const { ref, index, pick, touring } = useTour(TOUR.length, TOUR_MS);
  const [cards, setCards] = useState(initial);
  const [picked, setPicked] = useState<Category | null>(null);
  const category = picked ?? TOUR[index];
  const ranked = rankCards(cards, category, DEFAULT_VALUATION_MAP);

  /** Anything done by hand ends the tour where it stands. */
  const hold = (next: Category = category) => {
    pick(index);
    setPicked(next);
  };

  return (
    <div ref={ref} className="deck">
      <div className="deck-stage" style={{ "--rows": Math.ceil((cards.length - 1) / 2) } as CSSProperties}>
        {cards.map((card) => {
          const slot = ranked.findIndex((r) => r.card.id === card.id);
          const { multiplier, boosted } = ranked[slot];
          const place = slotStyle(cards.length, slot) as CSSProperties;
          // The sample cards are simply there; one picked later fades in.
          const arrives = !initial.includes(card) && "animate-in fade-in duration-500";
          const rate = rateText(card.program, multiplier);
          return (
            <div key={card.id} className="contents">
              <div className="deck-card" data-slot={slot} style={{ ...place, zIndex: 10 - slot }}>
                <CardFace
                  card={card}
                  priority
                  sizes="(max-width: 767px) 92vw, 390px"
                  className={cn("shadow-[var(--cd-shadow-lifted)]", arrives)}
                />
              </div>
              <p className={cn("deck-label", arrives)} data-slot={slot} style={place}>
                <span
                  className={cn(
                    "block font-display text-[22px] leading-none transition-colors duration-[var(--cd-dur-glide)] ease-out",
                    slot > 0 && "text-muted",
                  )}
                >
                  {/* Keyed, so a new rate fades in as its card travels. */}
                  <span key={rate} className="inline-block animate-in fade-in duration-500">
                    {rate}
                    {boosted && "*"}
                  </span>
                </span>
                <span className="mt-1.5 block text-[13px] leading-snug text-muted">{card.name}</span>
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 border-t border-line pt-6">
        <CategoryBar
          compact
          value={category}
          // Choosing the chosen one again would clear it; here one always shows.
          onChange={(next) => hold(next ?? category)}
        />
        <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <AnswerLine category={category} ranked={ranked} live={!touring} className="min-h-[3lh] max-w-[62ch] sm:min-h-[1lh]" />
          <CardChooser
            cards={cards}
            min={MIN_CARDS}
            max={MAX_CARDS}
            outline
            onToggle={(card, on) => {
              hold();
              setCards((all) => {
                if (on) return all.length >= MAX_CARDS ? all : [...all, card];
                return all.length <= MIN_CARDS ? all : all.filter((c) => c.id !== card.id);
              });
            }}
            onReset={() => setCards(initial)}
          />
        </div>
      </div>
    </div>
  );
}
