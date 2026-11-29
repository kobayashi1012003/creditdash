"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDownIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import type { Card, CardCredit } from "@/data/types";
import { PROGRAM_LABELS } from "@/data/types";
import { rateText } from "@/data/programs";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/categories";
import { centsPerPoint, multiplierFor, rateFor } from "@/lib/calculators/engine";
import { cardAnnualCreditValue } from "@/lib/credits";
import { usd } from "@/lib/format";
import { addCard, useIsLoading, usePlan, useValuations, useWallet } from "@/lib/data";
import { canAddCard, cardCount, FREE_CARD_LIMIT } from "@/lib/plan";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Button } from "@/components/ui/button";
import { Menu, MenuGroup, MenuItem } from "@/components/ui/menu";
import { Tip } from "@/components/ui/tooltip";

/**
 * Compare, laid out like Apple's product comparison (owner, 28 November
 * 2026): three equal columns, two on a phone, each headed by a card picker
 * (rows of card art, grouped by bank) that stays at the top while the page
 * scrolls; the card face, name and fee under it, with a close button to
 * empty the column; then sections of centred values, each with a small
 * caption, and no label column. A narrow sidebar (a row on phones) jumps
 * to any section or spend category. The winning value in a row is bold,
 * decided on value at the user's own valuations, never the multiplier.
 */

const DEFAULT = ["amex-gold", "csr", "venture-x"];
/** Categories worth a row. "Everything else" is the base rate, so it stays. */
const ROWS: Category[] = CATEGORIES.filter((c) => c !== "transit");
const PER_YEAR: Record<CardCredit["period"], number> = { monthly: 12, quarterly: 4, semiannual: 2, annual: 1 };
const EASE = [0.23, 1, 0.32, 1] as const;

/** Third column from `md`; a phone shows two, as Apple's does. */
const COL = (i: number) => cn("min-w-0", i === 2 && "max-md:hidden");
const GRID = "grid grid-cols-2 gap-x-4 sm:gap-x-8 md:grid-cols-3";

/** Where the quick links go: sections, and the spend categories within Earning. */
const NAV: { id: string; label: string; sub?: boolean }[] = [
  { id: "cmp-cards", label: "Cards" },
  { id: "cmp-earning", label: "Earning" },
  ...ROWS.map((c) => ({ id: `cmp-${c}`, label: CATEGORY_LABELS[c], sub: true })),
  { id: "cmp-credits", label: "Credits" },
  { id: "cmp-travel", label: "Travel" },
  { id: "cmp-perks", label: "Perks" },
];

/** Clears the sticky pickers when a quick link scrolls to its target. */
const ANCHOR = "scroll-mt-[120px] lg:scroll-mt-[84px]";

export function CompareView({ all }: { all: Card[] }) {
  const [ids, setIds] = useState<(string | null)[]>(DEFAULT);
  const [active, setActive] = useState(NAV[0].id);
  // After a quick link, the clicked entry stays marked while the page glides
  // to it; scrolling by hand takes over again once it has arrived.
  const locked = useRef(false);
  const wallet = useWallet();
  const plan = usePlan();
  const valuations = useValuations();
  const isLoading = useIsLoading();
  const owned = new Set(wallet.map((e) => e.card.id));
  const roomForMore = canAddCard(plan, wallet.length);

  // A card in the wallet compares with the cardholder's own category picks.
  const cards: (Card | null)[] = ids.map((id) =>
    id ? (wallet.find((e) => e.card.id === id)?.card ?? all.find((c) => c.id === id) ?? null) : null,
  );
  const set = (slot: number, id: string | null) => setIds((prev) => prev.map((x, i) => (i === slot ? id : x)));
  const banks = [...new Set(all.map((c) => c.issuer))].sort();

  // The quick link for whatever is at the top of the reading area.
  useEffect(() => {
    const targets = NAV.map((n) => document.getElementById(n.id)).filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (seen[0] && !locked.current) setActive(seen[0].target.id);
      },
      { rootMargin: "-80px 0px -60% 0px" },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  function jump(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    locked.current = true;
    const release = () => {
      locked.current = false;
      window.removeEventListener("scrollend", release);
    };
    window.addEventListener("scrollend", release);
    // A backstop for a page that was already there, or no scrollend event.
    window.setTimeout(release, 1500);
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    setActive(id);
  }

  return (
    <div className="pb-10 lg:grid lg:grid-cols-[140px_minmax(0,1fr)] lg:gap-10">
      {/* The quick links, beside the comparison from lg. */}
      <nav aria-label="Jump to" className="max-lg:hidden">
        <ul className="sticky top-6 space-y-0.5 text-[13px]">
          {NAV.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => jump(n.id)}
                aria-current={active === n.id || undefined}
                className={cn(
                  "relative w-full rounded-control py-1.5 text-left transition-colors duration-[var(--cd-dur-hover)] ease-out",
                  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                  n.sub ? "pl-5" : "pl-2.5 font-medium",
                  active === n.id ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                {active === n.id && (
                  <motion.span
                    layoutId="compare-nav-mark"
                    className="absolute inset-y-1.5 left-0 w-0.5 rounded-pill bg-ink"
                    transition={{ duration: 0.25, ease: EASE }}
                  />
                )}
                {n.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0">
        {/* The pickers stay at the top while the comparison scrolls past. */}
        <div className="sticky top-0 z-20 -mx-4 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          <div className={GRID}>
            {ids.map((id, i) => (
              <div key={i} className={COL(i)}>
                <CardPicker
                  label={`Card ${i + 1}`}
                  value={cards[i]}
                  banks={banks}
                  all={all}
                  taken={ids}
                  onPick={(next) => set(i, next)}
                />
              </div>
            ))}
          </div>
          {/* The quick links as a row, where there is no sidebar. */}
          <div className="-mx-4 mt-2.5 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden">
            {NAV.filter((n) => n.id !== "cmp-cards").map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => jump(n.id)}
                className={cn(
                  "shrink-0 rounded-control border px-2.5 py-1 text-[12px] transition-colors duration-[var(--cd-dur-hover)]",
                  active === n.id ? "border-ink text-ink" : "border-line text-muted",
                )}
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>

        {/* The cards themselves. */}
        <div id="cmp-cards" className={cn(GRID, ANCHOR, "mt-10")}>
          {cards.map((card, i) => (
            <div key={i} className={cn(COL(i), "text-center")}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={card?.id ?? "empty"}
                  initial={{ opacity: 0, transform: "translateY(8px)" }}
                  animate={{ opacity: 1, transform: "translateY(0px)" }}
                  exit={{ opacity: 0, transform: "translateY(-4px)" }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  {card ? (
                    <>
                      <div className="relative mx-auto max-w-[260px] px-2">
                        <CardFace card={card} sizes="(max-width: 768px) 42vw, 260px" priority={i === 0} />
                        <Tip label="Remove from the comparison">
                          <button
                            type="button"
                            onClick={() => set(i, null)}
                            aria-label={`Remove ${card.name} from the comparison`}
                            className={cn(
                              "absolute -top-2.5 right-0 grid size-7 place-items-center rounded-pill border border-line bg-surface text-muted shadow-soft",
                              "after:absolute after:-inset-1.5 after:rounded-pill after:content-['']",
                              "transition-[color,border-color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.94]",
                              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                            )}
                          >
                            <XIcon size={13} weight="bold" />
                          </button>
                        </Tip>
                      </div>
                      <p className="mt-6 font-display text-[22px] leading-tight tracking-[-0.025em] sm:text-[26px]">
                        {card.name}
                      </p>
                      <p className="mt-1 text-[14px] text-muted">{card.issuer}</p>
                      <p className="mt-4 text-[15px]">
                        {card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}
                      </p>
                      {card.firstYearFee !== undefined && card.firstYearFee !== card.annualFee && (
                        <p className="text-[13px] text-muted">
                          {card.firstYearFee === 0 ? "No fee" : usd(card.firstYearFee)} the first year
                        </p>
                      )}
                      <div className="mt-5">
                        {owned.has(card.id) ? (
                          <p className="inline-flex h-10 items-center gap-1.5 text-[13px] text-muted">
                            <CheckIcon size={14} weight="bold" />
                            In your wallet
                          </p>
                        ) : (
                          <Button variant="outline" disabled={isLoading || !roomForMore} onClick={() => addCard(card.id)}>
                            Add to wallet
                          </Button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="mx-auto max-w-[260px] px-2">
                      <div className="grid aspect-[1.586/1] place-items-center rounded-card border border-dashed border-line text-[13px] text-muted">
                        Choose a card above
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          ))}
        </div>

        {!isLoading && !roomForMore && cards.some((c) => c && !owned.has(c.id)) && (
          <p className="mt-6 text-center text-[13px] leading-relaxed text-muted">
            Your free plan holds {cardCount(FREE_CARD_LIMIT)} and your wallet is full. Remove one in the Wallet, or
            move to Premium, to add another.
          </p>
        )}

        <Section id="cmp-earning" title="Earning">
          {ROWS.map((cat) => (
            <Row
              key={cat}
              id={`cmp-${cat}`}
              cards={cards}
              score={(c) => multiplierFor(rateFor(c, cat)) * centsPerPoint(c.program, valuations)}
              icon={<CategoryIcon category={cat} size={18} />}
              render={(c) => {
                const rate = rateFor(c, cat);
                const r = (m: number) => rateText(c.program, m);
                const big = rate.boost ? r(rate.boost.multiplier) : r(rate.multiplier);
                const note = rate.boost
                  ? `${rate.boost.where}, ${r(rate.multiplier)} elsewhere`
                  : rate.source === "rotating"
                    ? "this quarter, once activated"
                    : rate.source === "chosen"
                      ? "as the chosen category"
                      : null;
                return { value: big, caption: CATEGORY_LABELS[cat], note };
              }}
            />
          ))}
          <Row
            cards={cards}
            render={(c) => ({ value: PROGRAM_LABELS[c.program], caption: "Rewards program", small: true })}
          />
        </Section>

        <Section id="cmp-credits" title="Credits">
          <Row
            cards={cards}
            score={(c) => cardAnnualCreditValue(c)}
            render={(c) => {
              const v = cardAnnualCreditValue(c);
              return { value: v === 0 ? "None" : usd(v), caption: "In credits a year" };
            }}
          />
          <ListRow
            cards={cards}
            items={(c) =>
              c.credits.map((credit) => ({
                key: credit.id,
                text: credit.name,
                sub: `${usd(credit.amount * PER_YEAR[credit.period])} a year`,
              }))
            }
            empty="No credits"
          />
        </Section>

        <Section id="cmp-travel" title="Travel">
          <Row
            cards={cards}
            score={(c) => (c.loungeAccess ? 1 : 0)}
            render={(c) => ({ value: c.loungeAccess ?? "None", caption: "Lounge access", small: true })}
          />
          <Row
            cards={cards}
            // An unstated fee never wins the row.
            score={(c) => (c.foreignTransactionFee === null ? -100 : -c.foreignTransactionFee)}
            render={(c) => ({
              value:
                c.foreignTransactionFee === null
                  ? "Not stated"
                  : c.foreignTransactionFee === 0
                    ? "None"
                    : `${c.foreignTransactionFee}%`,
              caption: "Foreign transaction fee",
            })}
          />
        </Section>

        <Section id="cmp-perks" title="Perks">
          <ListRow
            cards={cards}
            items={(c) => (c.perks ?? []).map((p) => ({ key: p.id, text: p.name }))}
            empty="No listed perks"
          />
        </Section>
      </div>
    </div>
  );
}

/** A column's card picker: rows of card art and name, grouped by bank. */
function CardPicker({
  label,
  value,
  banks,
  all,
  taken,
  onPick,
}: {
  label: string;
  value: Card | null;
  banks: string[];
  all: Card[];
  taken: (string | null)[];
  onPick: (id: string) => void;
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
          <span className={cn("min-w-0 flex-1 truncate text-[14px]", value ? "font-medium" : "text-muted")}>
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

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("mt-12 border-t border-line pt-8 sm:mt-14", ANCHOR)}>
      <h2 className="font-display text-[28px] leading-tight tracking-[-0.03em] sm:text-[34px]">{title}</h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/**
 * One row: a centred value per card, a small caption under each. The best
 * value is bold; a tie between every card marks nothing.
 */
function Row({
  id,
  cards,
  render,
  score,
  icon,
}: {
  id?: string;
  cards: (Card | null)[];
  render: (c: Card) => { value: string; caption: string; note?: string | null; small?: boolean };
  score?: (c: Card) => number;
  icon?: ReactNode;
}) {
  const present = cards.filter((c): c is Card => Boolean(c));
  const scores = score ? present.map(score) : [];
  const best = scores.length ? Math.max(...scores) : null;
  const tie = scores.length < 2 || scores.every((s) => s === scores[0]);

  return (
    <div id={id} className={cn(GRID, "py-5", id && ANCHOR)}>
      {cards.map((card, i) => {
        if (!card) return <div key={i} className={COL(i)} />;
        const { value, caption, note, small } = render(card);
        const wins = Boolean(score) && !tie && score!(card) === best;
        return (
          <div key={card.id} className={cn(COL(i), "relative flex flex-col items-center text-center")}>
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

/** A list per card, such as its credits: lengths differ, so rows do not align. */
function ListRow({
  cards,
  items,
  empty,
}: {
  cards: (Card | null)[];
  items: (c: Card) => { key: string; text: string; sub?: string }[];
  empty: string;
}) {
  return (
    <div className={cn(GRID, "py-4")}>
      {cards.map((card, i) => {
        if (!card) return <div key={i} className={COL(i)} />;
        const list = items(card);
        return (
          <ul key={card.id} className={cn(COL(i), "space-y-3 text-center")}>
            {list.length === 0 ? (
              <li className="text-[14px] text-muted">{empty}</li>
            ) : (
              list.map((it) => (
                <li key={it.key}>
                  <p className="text-[14px] leading-snug">{it.text}</p>
                  {it.sub && <p className="text-[12px] text-muted tabular-nums">{it.sub}</p>}
                </li>
              ))
            )}
          </ul>
        );
      })}
    </div>
  );
}
