import type { CSSProperties } from "react";
import type { Card } from "@/data/types";
import { CardFace } from "@/components/ui/card-face";

/**
 * Real cards standing in a rack, each turned a little away. One card and
 * seven are drawn at the same size and angle, so the two plans compare at a
 * glance. They stand still; hovering one lifts it (`.rack*` in globals.css).
 */
export function CardRack({ cards, label }: { cards: Card[]; label: string }) {
  return (
    <div role="img" aria-label={label} className="rack" style={{ "--n": cards.length } as CSSProperties}>
      {cards.map((card, i) => (
        <div key={card.id} aria-hidden className="rack-card" style={{ "--i": i } as CSSProperties}>
          <div className="rack-face">
            <CardFace card={card} priority sizes="210px" />
          </div>
        </div>
      ))}
    </div>
  );
}
