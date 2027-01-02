"use client";

import type { ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react";
import type { Card } from "@/data/types";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";
import { Menu, MenuGroup, MenuItem } from "@/components/ui/menu";

/**
 * Compare's columns, card picker and rows, with no tie to anyone's data, so
 * the Features page's demo is drawn with the same ones (owner, 1 January
 * 2027). Keep `lib/data` out of this file.
 */

/** Third column from `md`; a phone shows two, as Apple's does. */
export const COL = (i: number) => cn("min-w-0", i === 2 && "max-md:hidden");
export const GRID = "grid grid-cols-2 gap-x-4 sm:gap-x-8 md:grid-cols-3";
export const GRID_THREE = "grid grid-cols-3 gap-x-2.5 sm:gap-x-8";

/** Clears the sticky pickers when a quick link scrolls to its target. */
export const ANCHOR = "scroll-mt-[120px] lg:scroll-mt-[84px]";

/** A column's card picker: rows of card art and name, grouped by bank. */
export function CardPicker({
  label,
  value,
  banks,
  all,
  taken,
  onPick,
  tight = false,
}: {
  label: string;
  value: Card | null;
  banks: string[];
  all: Card[];
  taken: (string | null)[];
  onPick: (id: string) => void;
  /** Below `sm`, the art alone: for three columns on a phone, each named underneath. */
  tight?: boolean;
}) {
  return (
    <Menu
      align="start"
      popupClassName="w-[300px]"
      trigger={
        <button
          type="button"
          aria-label={`${label}: ${value ? value.name : "none chosen"}. Change card`}
          className={cn(
            tight && "max-sm:justify-between max-sm:gap-1 max-sm:pr-1.5",
            "flex h-11 w-full items-center gap-2.5 rounded-inner border border-line bg-surface pr-3 pl-1.5 text-left",
            "transition-[border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          )}
        >
          {value ? (
            <span className="w-12 shrink-0">
              <CardFace card={value} sizes="48px" />
            </span>
          ) : (
            <span aria-hidden className="aspect-[1.586/1] w-12 shrink-0 rounded-[3px] border border-dashed border-line" />
          )}
          <span className={cn("min-w-0 flex-1 truncate text-[14px]", tight && "max-sm:sr-only", value ? "font-medium" : "text-muted")}>
            {value ? value.name : "Choose a card"}
          </span>
          <CaretDownIcon size={14} weight="bold" aria-hidden className="shrink-0 text-muted" />
        </button>
      }
    >
      {banks.map((bank) => (
        <MenuGroup key={bank} label={bank}>
          {all
            .filter((c) => c.issuer === bank)
            .map((c) => (
              <MenuItem
                key={c.id}
                selected={value?.id === c.id}
                disabled={taken.includes(c.id) && value?.id !== c.id}
                onClick={() => onPick(c.id)}
              >
                <CardFace card={c} sizes="56px" className="w-14 shrink-0" />
                <span className="min-w-0 truncate text-[14px] text-ink">{c.name}</span>
              </MenuItem>
            ))}
        </MenuGroup>
      ))}
    </Menu>
  );
}

/**
 * One row: a centred value per card, a small caption under each. The best
 * value is bold; a tie between every card marks nothing.
 */
export function Row({
  id,
  cards,
  render,
  score,
  icon,
  soft = false,
  three = false,
}: {
  id?: string;
  cards: (Card | null)[];
  render: (c: Card) => { value: string; caption: string; note?: string | null; small?: boolean };
  score?: (c: Card) => number;
  icon?: ReactNode;
  /** A newly picked card's value fades in rather than appearing. */
  soft?: boolean;
  /** All three columns at every width, where the app shows two on a phone. */
  three?: boolean;
}) {
  const present = cards.filter((c): c is Card => Boolean(c));
  const scores = score ? present.map(score) : [];
  const best = scores.length ? Math.max(...scores) : null;
  const tie = scores.length < 2 || scores.every((s) => s === scores[0]);

  return (
    <div id={id} className={cn(three ? GRID_THREE : GRID, "py-5", id && ANCHOR)}>
      {cards.map((card, i) => {
        if (!card) return <div key={i} className={three ? "min-w-0" : COL(i)} />;
        const { value, caption, note, small } = render(card);
        const wins = Boolean(score) && !tie && score!(card) === best;
        return (
          <div key={card.id} className={cn(three ? "min-w-0" : COL(i), "relative flex flex-col items-center text-center", soft && "animate-in fade-in duration-500")}>
            {icon && <span className="mb-1.5 text-muted">{icon}</span>}
            <p
              className={cn(
                "tabular-nums",
                small ? "text-[15px] leading-snug" : "font-display text-[24px] leading-none tracking-[-0.03em] sm:text-[28px]",
                wins ? "font-semibold" : small ? "font-normal" : "font-normal text-ink/80",
              )}
            >
              {value}
              {wins && <span className="sr-only"> (best)</span>}
            </p>
            <p className="mt-1.5 text-[13px] text-muted">{caption}</p>
            {note && <p className="mt-1 max-w-[24ch] text-[12px] leading-snug text-muted">{note}</p>}
          </div>
        );
      })}
    </div>
  );
}
