"use client";

import { SlidersHorizontalIcon } from "@phosphor-icons/react";
import type { Card } from "@/data/types";
import { CARDS } from "@/data/cards.seed";
import { CardFace } from "@/components/ui/card-face";
import { Button } from "@/components/ui/button";
import { Menu, MenuCheckboxItem, MenuGroup, MenuItem, MenuSeparator } from "@/components/ui/menu";

/** Which cards a demo is playing with, from `min` to `max`, from the catalog. */
export function CardChooser({
  cards,
  min,
  max,
  outline = false,
  onToggle,
  onReset,
}: {
  cards: Card[];
  min: number;
  max: number;
  /** A bordered button, where choosing cards is the point. */
  outline?: boolean;
  onToggle: (card: Card, on: boolean) => void;
  onReset: () => void;
}) {
  const chosen = new Set(cards.map((c) => c.id));
  return (
    <Menu
      popupClassName="w-[300px]"
      trigger={
        <Button variant={outline ? "outline" : "ghost"} size="sm" className={outline ? undefined : "-mr-3.5"}>
          <SlidersHorizontalIcon size={15} />
          Change cards
        </Button>
      }
    >
      <MenuGroup
        label={
          cards.length >= max
            ? `${max} of ${max} cards. Untick one to swap it.`
            : `Cards, ${cards.length} of ${max}`
        }
      >
        {CARDS.map((card) => {
          const on = chosen.has(card.id);
          return (
            <MenuCheckboxItem
              key={card.id}
              checked={on}
              onCheckedChange={(next) => onToggle(card, next)}
              disabled={on ? cards.length <= min : cards.length >= max}
              rowHighlight
            >
              <CardFace card={card} sizes="56px" className="w-14 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-[14px] leading-tight">{card.name}</span>
                <span className="block truncate text-[12px] leading-tight opacity-70">{card.issuer}</span>
              </span>
            </MenuCheckboxItem>
          );
        })}
      </MenuGroup>
      <MenuSeparator />
      <MenuItem onClick={onReset}>Back to the sample cards</MenuItem>
    </Menu>
  );
}
