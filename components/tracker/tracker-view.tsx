"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRightIcon,
  LightningIcon,
  ListBulletsIcon,
  PlusIcon,
  SlidersHorizontalIcon,
  SquaresFourIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import type { Card, CardCredit, UserCard } from "@/data/types";
import { PROGRAM_LABELS } from "@/data/types";
import { isCashBack } from "@/data/programs";
import { creditStateIn, liveCredits } from "@/lib/credits";
import { daysUntilReset, trackerYears } from "@/lib/credits/reset";
import { useToday } from "@/lib/use-today";
import { longDate, money, monthName, pointsValue, pts, usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  clearOpenedDay,
  setAnniversary,
  useCreditUsage,
  useIsLoading,
  usePointBalances,
  useValuations,
  useWallet,
  type WalletEntry,
} from "@/lib/data";
import type { CreditUsage } from "@/lib/data/schema";
import { TRACKER_CARD_KEY, useStoredValue } from "@/lib/use-stored-value";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { useStoredFlag } from "@/lib/use-stored-flag";
import { Tip } from "@/components/ui/tooltip";
import { CountUp } from "@/components/ui/count-up";
import { Widget } from "@/components/ui/widget";
import { ProgressRing } from "@/components/ui/progress-ring";
import { CardFace } from "@/components/ui/card-face";
import { CreditRow } from "@/components/tracker/credit-row";
import { CustomizeDrawer } from "@/components/tracker/customize-drawer";
import { arrangeCredits, creditTint } from "@/lib/tracker-prefs";
import { localDate } from "@/lib/credits/autofill";
import { openedDateProblem } from "@/lib/opened-date";
import { Button } from "@/components/ui/button";

/** Which card the Tracker last showed, in this browser. */

/** The app's ease-out curve (--cd-ease-out), for Motion, which takes numbers. */
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/** The switcher's first choice, stored in place of a card id. */
const ALL_CARDS = "all";

/**
 * One card's credit totals for a year (null: what runs now). Hidden credits
 * leave the totals as well as the list: hiding one says it is not worth
 * tracking. A past year keeps credits that ended later.
 */
function cardTotals(card: Card, userCard: UserCard, usage: CreditUsage, year: number | null) {
  const { shown } = arrangeCredits(
    liveCredits(card.credits, year === null ? new Date() : new Date(year, 0, 1)),
    userCard.prefs,
  );
  const states = shown.map((credit) => ({
    credit,
    state: creditStateIn(credit, userCard, usage, year),
  }));
  // Three different kinds of money, kept apart (owner, 6 November 2026):
  // used (auto-filled periods included, said so), and what is left. Auto-fill
  // is the user's own choice to count a credit as used, so it is not asked
  // to be confirmed (owner, 7 November 2026).
  const available = states.reduce((s, x) => s + x.state.available, 0);
  const used = states.reduce((s, x) => s + x.state.usedTotal, 0);
  const assumed = states.reduce((s, x) => s + x.state.assumedTotal, 0);

  // Not just "ends this month": an anniversary credit can be days from
  // resetting in May. What matters is the window closing, whenever that is.
  //
  // The test is on the closing window, not the year. A credit whose October
  // is spent but whose year is not would otherwise show here with nothing
  // left to claim, which is the opposite of a useful reminder.
  const expiring = states
    .filter(
      ({ credit, state }) =>
        state.expiringSoon &&
        state.currentIndex !== -1 &&
        credit.amount - (state.used[state.currentIndex] ?? 0) > 0,
    )
    .map(({ credit, state }) => ({
      name: credit.name,
      left: credit.amount - (state.used[state.currentIndex] ?? 0),
      days: daysUntilReset({
        period: credit.period,
        resetBasis: credit.resetBasis,
        anniversaryMonth: userCard.anniversaryMonth,
        anniversaryDay: userCard.anniversaryDay,
      }),
    }))
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

  return { available, used, assumed, expiring };
}

type Expiring = ReturnType<typeof cardTotals>["expiring"];

/** What resets soon, as the summary's tile states it. */
type Soon = { left: number; days: number | null; names: string[] };

function soonOf(expiring: Expiring, names = expiring.map((x) => x.name)): Soon {
  return {
    left: expiring.reduce((s, x) => s + x.left, 0),
    days: expiring.reduce<number | null>(
      (min, x) => (x.days === null ? min : min === null ? x.days : Math.min(min, x.days)),
      null,
    ),
    names,
  };
}

/** "in 3 days", "tomorrow", "today". */
function inDays(days: number | null): string {
  if (days === null) return "soon";
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

export function TrackerView() {
  const entries = useWallet();
  const usage = useCreditUsage();
  const balances = usePointBalances();
  const valuations = useValuations();
  const isLoading = useIsLoading();
  const [storedId, setStoredId] = useStoredValue(TRACKER_CARD_KEY);
  const reduceMotion = useReducedMotion();
  // Redraws at local midnight, so New Year's Eve rolls over on screen.
  useToday();
  const [pickedYear, setPickedYear] = useState<number | null>(null);

  if (isLoading) return <TrackerSkeleton />;

  if (entries.length === 0) {
    return (
      <Widget title="Nothing to track yet">
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-muted">
          Add a card in the Wallet and any credits it offers show up here.
        </p>
        <Button className="mt-5" nativeButton={false} render={<Link href="/wallet" />}>
          <PlusIcon size={17} />
          Add a card
        </Button>
      </Widget>
    );
  }

  // The last card shown, if it is still in the wallet. Otherwise, and on a
  // first visit, every card together (owner, 30 November 2026); with one
  // card there is nothing to add up, so it opens straight on it.
  const selected =
    entries.find((e) => e.card.id === storedId) ?? (entries.length === 1 ? entries[0] : null);

  const pickCard = (id: string) => {
    setPickedYear(null);
    setStoredId(id);
  };

  if (!selected) {
    return (
      <div className="@container min-w-0 space-y-6">
        <CardSwitcher entries={entries} selectedId={ALL_CARDS} onSelect={pickCard} />
        <motion.div
          key="all"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(6px)" }}
          animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0px)" }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="space-y-6"
        >
          <AllCards
            entries={entries}
            usage={usage}
            balances={balances}
            valuations={valuations}
            onOpen={(id) => {
              pickCard(id);
              window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
            }}
          />
        </motion.div>
      </div>
    );
  }

  const { card, userCard } = selected;
  // History by year (lib/credits/reset.ts). null is what runs now; a past
  // year is offered back to the year the card was opened.
  const thisYear = new Date().getFullYear();
  const years = trackerYears(userCard.openedOn);
  const year = pickedYear !== null && pickedYear !== thisYear && years.includes(pickedYear) ? pickedYear : null;
  const { used, available, assumed, expiring } = cardTotals(card, userCard, usage, year);
  const balance = balances.find((b) => b.program === card.program);

  return (
    // Container, not viewport: how much room these widgets get depends on
    // whether the calculator panel is docked, which no breakpoint knows.
    <div className="@container min-w-0 space-y-6">
      {entries.length > 1 && (
        <CardSwitcher entries={entries} selectedId={card.id} onSelect={pickCard} />
      )}

      {/* The year shown and the date the card was opened sit together: the
          opened date is what sets how far back the years go, and the day
          anniversary credits reset on (owner, 30 November 2026). */}
      {(years.length > 1 || (!card.pending && card.credits.length > 0)) && (
        <div className="space-y-3">
          {years.length > 1 && (
            <YearSwitcher years={years} year={year ?? thisYear} onSelect={(y) => setPickedYear(y === thisYear ? null : y)} />
          )}
          {!card.pending && card.credits.length > 0 && (
            <OpenedField
              userCard={userCard}
              cardName={userCard.nickname ?? card.name}
              anniversary={card.credits.some((c) => c.resetBasis === "anniversary")}
              canGoBack={years.length > 1}
            />
          )}
        </div>
      )}

      {/* Keyed by card, so switching fades the new card's numbers in rather
          than swapping them under the reader's eye. */}
      <motion.div
        key={`${card.id}:${year ?? "now"}`}
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(6px)" }}
        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0px)" }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
        className="space-y-6"
      >
        {card.pending ? (
          // Added before its data: nothing to tick or add up yet, so say
          // that rather than "no credits" or a fee of $0.
          <Widget title={userCard.nickname ?? card.name}>
            <p className="max-w-[56ch] text-sm leading-relaxed text-muted">
              Details for this card are coming soon. Its credits, fee and earn
              rates will show here once they are added, with nothing for you to
              redo.
            </p>
          </Widget>
        ) : (
        <>
        <SummaryStrip
          label={`${userCard.nickname ?? card.name} at a glance`}
          year={year}
          used={used}
          available={available}
          assumed={assumed}
          soon={year === null ? soonOf(expiring) : null}
          points={
            year === null && !isCashBack(card.program) && balance && balance.balance > 0
              ? {
                  big: pts(balance.balance),
                  sub: `about ${usd(pointsValue(balance.balance, valuations[card.program] ?? 1))}, ${PROGRAM_LABELS[card.program]}`,
                }
              : null
          }
        />
        {year !== null && <PastYearNote year={year} onBack={() => setPickedYear(null)} />}

        <CardCredits card={card} userCard={userCard} usage={usage} year={year} />
        </>
        )}
      </motion.div>
    </div>
  );
}

/**
 * Every card together (owner, 30 November 2026): the same four tiles over
 * the whole wallet, then a row per card that opens it. This year only;
 * history by year is per card.
 */
function AllCards({
  entries,
  usage,
  balances,
  valuations,
  onOpen,
}: {
  entries: WalletEntry[];
  usage: CreditUsage;
  balances: ReturnType<typeof usePointBalances>;
  valuations: ReturnType<typeof useValuations>;
  onOpen: (cardId: string) => void;
}) {
  const rows = entries.map((entry) => ({
    entry,
    totals: entry.card.pending ? null : cardTotals(entry.card, entry.userCard, usage, null),
  }));
  const totals = rows.flatMap((r) => (r.totals ? [r.totals] : []));
  const expiring = rows
    .flatMap((r) =>
      (r.totals?.expiring ?? []).map((x) => ({ ...x, card: r.entry.userCard.nickname ?? r.entry.card.name })),
    )
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

  // Points across every program with a balance, at the user's valuations.
  const held = balances.filter((b) => b.balance > 0 && !isCashBack(b.program));
  const pointsWorth = held.reduce((s, b) => s + pointsValue(b.balance, valuations[b.program] ?? 1), 0);

  return (
    <>
      <SummaryStrip
        label="All cards at a glance"
        used={totals.reduce((s, t) => s + t.used, 0)}
        available={totals.reduce((s, t) => s + t.available, 0)}
        assumed={totals.reduce((s, t) => s + t.assumed, 0)}
        soon={soonOf(
          expiring,
          // Named while short; past two, counted, so the tile stays two lines.
          expiring.length <= 2
            ? expiring.map((x) => `${x.name} (${x.card})`)
            : [
                `${expiring.length} credits on ${new Set(expiring.map((x) => x.card)).size} ${
                  new Set(expiring.map((x) => x.card)).size === 1 ? "card" : "cards"
                }`,
              ],
        )}
        points={
          held.length > 0
            ? {
                big: usd(pointsWorth),
                sub: `in points, across ${held.length} ${held.length === 1 ? "program" : "programs"}`,
              }
            : null
        }
      />

      <section
        aria-labelledby="by-card"
        className="rounded-widget border border-line bg-surface p-2 shadow-soft sm:p-3"
      >
        <h2 id="by-card" className="px-3 pt-3 pb-2 text-[15px] font-medium">
          By card
        </h2>
        <ul>
          {rows.map(({ entry, totals: t }) => {
            const { card, userCard } = entry;
            const name = userCard.nickname ?? card.name;
            const share = t && t.available > 0 ? Math.min(1, t.used / t.available) : 0;
            const soon = t ? soonOf(t.expiring) : null;
            return (
              <li key={card.id} className="border-t border-line first:border-t-0">
                <button
                  type="button"
                  onClick={() => onOpen(card.id)}
                  className={cn(
                    "grid w-full grid-cols-[56px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-inner px-3 py-4 text-left",
                    "@2xl:grid-cols-[64px_minmax(0,1fr)_minmax(0,260px)] @2xl:gap-x-6",
                    "transition-[background-color,transform] duration-[var(--cd-dur-hover)] ease-out hover:bg-panel active:scale-[0.99]",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
                  )}
                >
                  <CardFace card={card} sizes="64px" />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-medium">{name}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-muted">
                      {!t
                        ? "Details coming soon"
                        : t.available === 0
                          ? "No credits to track"
                          : soon && soon.names.length > 0
                            ? `${money(soon.left)} resets ${inDays(soon.days)}`
                            : "Nothing resetting soon"}
                    </span>
                  </span>
                  {t && t.available > 0 && (
                    <span className="col-span-2 @2xl:col-span-1">
                      <span aria-hidden className="block h-1.5 overflow-hidden rounded-pill bg-panel">
                        <span
                          className="block h-full origin-left rounded-pill bg-ink"
                          style={{ transform: `scaleX(${share})` }}
                        />
                      </span>
                      <span className="mt-1.5 block text-[13px] text-muted tabular-nums">
                        <span className="text-ink">{money(t.used)}</span> of {usd(t.available)} used
                      </span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

/**
 * One row of small cards above the stats, one tap to change, with every
 * card together first. A radio group: one tab stop, arrow keys move and
 * choose. It scrolls sideways on a phone rather than wrapping, so it stays
 * one line however many cards there are.
 */
function CardSwitcher({
  entries,
  selectedId,
  onSelect,
}: {
  entries: WalletEntry[];
  /** A card id, or ALL_CARDS. */
  selectedId: string;
  onSelect: (cardId: string) => void;
}) {
  const ids = [ALL_CARDS, ...entries.map((e) => e.card.id)];
  const index = ids.indexOf(selectedId);
  const { onKeyDown, itemProps } = useRovingFocus(ids.length, index, (i) => onSelect(ids[i]));
  const choice = (id: string, i: number, face: React.ReactNode, name: string) => {
    const on = id === selectedId;
    return (
      <button
        key={id}
        {...itemProps(i)}
        type="button"
        role="radio"
        aria-checked={on}
        // Just the name: the card pictures would be read out before it.
        aria-label={name}
        onClick={() => onSelect(id)}
        className={cn(
          "group w-[104px] shrink-0 rounded-inner text-left sm:w-[132px]",
          "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus",
        )}
      >
        {/* The chosen card lifts a little; the rest step back. */}
        <span
          className={cn(
            "block transition-[transform,opacity] duration-[var(--cd-dur-panel)] ease-[var(--cd-ease-out)] group-active:scale-[0.97]",
            on ? "-translate-y-1 opacity-100" : "opacity-50 group-hover:opacity-80",
          )}
        >
          {face}
        </span>
        <span
          className={cn(
            "mt-2 block truncate text-[13px] transition-colors duration-[var(--cd-dur-hover)]",
            on ? "font-medium text-ink" : "text-muted",
          )}
        >
          {name}
        </span>
        <span className="relative mt-1.5 block h-0.5">
          {on && (
            <motion.span
              layoutId="tracker-card-mark"
              className="absolute inset-0 rounded-pill bg-ink"
              transition={{ duration: 0.35, ease: EASE_OUT }}
            />
          )}
        </span>
      </button>
    );
  };
  const fan = entries.slice(0, 3);
  return (
    <div className="-mx-4 overflow-x-auto px-4 pt-2 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0.5">
      <div
        role="radiogroup"
        aria-label="Card to track"
        onKeyDown={onKeyDown}
        className="flex w-max gap-4"
      >
        {choice(
          ALL_CARDS,
          0,
          // The wallet's first cards fanned out at a card's size, so "all of
          // them" reads at a glance.
          <span aria-hidden className="relative block aspect-[1.586/1] w-full">
            {fan.map(({ card }, i) => (
              <span
                key={card.id}
                className="absolute w-[76%] drop-shadow-sm"
                style={{
                  left: `${fan.length === 1 ? 12 : (i * 24) / (fan.length - 1)}%`,
                  top: `${fan.length === 1 ? 12 : (i * 24) / (fan.length - 1)}%`,
                }}
              >
                <CardFace card={card} sizes="104px" />
              </span>
            ))}
          </span>,
          "All cards",
        )}
        {entries.map(({ card, userCard }, i) =>
          choice(
            card.id,
            i + 1,
            <CardFace card={card} sizes="(max-width: 640px) 104px, 132px" />,
            userCard.nickname ?? card.name,
          ),
        )}
      </div>
    </div>
  );
}

function CardCredits({
  card,
  userCard,
  usage,
  year,
}: {
  card: Card;
  userCard: UserCard;
  usage: CreditUsage;
  /** A past year, or null for what runs now. */
  year: number | null;
}) {
  const [customizing, setCustomizing] = useState(false);
  // List of rows, or the whole year as a grid. Remembered in this browser.
  const [yearView, setYearView] = useStoredFlag("creditdash:tracker-year-view", false);
  const valuations = useValuations();
  const { shown, hidden } = arrangeCredits(
    liveCredits(card.credits, year === null ? new Date() : new Date(year, 0, 1)),
    userCard.prefs,
  );
  const stateOf = (c: (typeof shown)[number]) => creditStateIn(c, userCard, usage, year);
  const used = shown.reduce((s, c) => s + stateOf(c).usedTotal, 0);
  const assumed = shown.reduce((s, c) => s + stateOf(c).assumedTotal, 0);
  const autofill = userCard.prefs?.autofill ?? {};
  // Points that post by themselves each anniversary count toward the fee
  // from the start of the card year, with nothing to tick.
  const bonus = card.anniversaryBonus;
  const bonusDollars = bonus ? pointsValue(bonus.points, valuations[card.program] ?? 0) : 0;

  if (card.credits.length === 0) {
    return (
      <Widget title={userCard.nickname ?? card.name}>
        <p className="text-sm leading-relaxed text-muted">
          No credits to track on this card.
          {card.annualFee === 0
            ? " It has no annual fee either, so there is nothing to earn back."
            : ` Its ${usd(card.annualFee)} fee has to be earned back through points alone.`}
        </p>
      </Widget>
    );
  }

  return (
    <Widget
      title={userCard.nickname ?? card.name}
      action={
        <div className="flex items-center gap-3">
          <div role="group" aria-label="View" className="flex rounded-inner border border-line p-0.5">
            {[
              { on: !yearView, label: "Show as a list", Icon: ListBulletsIcon, set: false },
              { on: yearView, label: "Show the whole year", Icon: SquaresFourIcon, set: true },
            ].map(({ on, label, Icon, set }) => (
              <Tip key={label} label={label}>
                <button
                  type="button"
                  aria-label={label}
                  aria-pressed={on}
                  onClick={() => setYearView(set)}
                  className={cn(
                    "grid size-7 place-items-center rounded-control transition-[background-color,color] duration-[var(--cd-dur-hover)] ease-out",
                    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                    on ? "bg-panel text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <Icon size={15} weight={on ? "bold" : "regular"} />
                </button>
              </Tip>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => setCustomizing(true)}>
            <SlidersHorizontalIcon size={15} />
            <span className="max-sm:sr-only">Customize</span>
          </Button>
        </div>
      }
    >
      <FeeBar annualFee={card.annualFee} creditsUsed={used + bonusDollars} />

      {bonus && (
        <div className="mt-5 flex items-start justify-between gap-4 rounded-inner border border-line px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[15px]">
              {pts(bonus.points)} anniversary {bonus.unit}
            </p>
            <p className="text-[13px] leading-snug text-muted">
              Post on their own every {monthName(userCard.anniversaryMonth)}{" "}
              {userCard.anniversaryDay ?? 1}. Nothing to use, and counted toward the fee.
            </p>
          </div>
          <p className="shrink-0 text-[13px] tabular-nums text-muted">
            about {money(bonusDollars)}
          </p>
        </div>
      )}

      {yearView ? (
        <YearGrid credits={shown} userCard={userCard} usage={usage} year={year} />
      ) : (
      <ul className="mt-6 space-y-6">
        {shown.map((credit) => (
          <CreditRow
            key={credit.id}
            cardId={card.id}
            credit={credit}
            anniversary={userCard}
            usage={usage}
            tint={creditTint(credit, userCard.prefs)}
            autoFill={Boolean(autofill[credit.id])}
            year={year}
          />
        ))}
      </ul>
      )}

      {assumed > 0 && (
        // One key for the striped boxes, under the credits rather than on
        // every row.
        <p className="mt-5 flex items-start gap-1.5 text-[13px] leading-relaxed text-muted">
          <LightningIcon size={14} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
          Striped boxes were marked used by auto-fill. Tap one to untick it if you did not use
          that credit.
        </p>
      )}

      {shown.length === 0 && (
        <p className="mt-6 text-sm text-muted">Every credit on this card is hidden.</p>
      )}
      {hidden.length > 0 && (
        <p className="mt-6 text-[13px] text-muted">
          {hidden.length} hidden.{" "}
          <button
            type="button"
            onClick={() => setCustomizing(true)}
            className="rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Show them in Customize
          </button>
        </p>
      )}

      <p className="mt-6 text-[13px] text-muted">
        Last checked {longDate(card.lastVerified)}. Confirm with {card.issuer}.
      </p>

      <CustomizeDrawer card={card} userCard={userCard} open={customizing} onOpenChange={setCustomizing} />
    </Widget>
  );
}

/**
 * When the card was opened. It sets the day anniversary credits reset on
 * (Venture X's travel credit renews on the exact date), and how far back
 * the year switcher goes, so someone moving their records into CreditDash
 * sets it first to fill in earlier years.
 */
function OpenedField({
  userCard,
  cardName,
  anniversary,
  canGoBack,
}: {
  userCard: UserCard;
  cardName: string;
  anniversary: boolean;
  canGoBack: boolean;
}) {
  const id = useId();
  const day = userCard.anniversaryDay;
  const month = monthName(userCard.anniversaryMonth);
  // Why the last date typed was not saved, shown under the field (QA-21).
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-inner border border-line bg-surface px-3.5 py-2.5">
      <p className="text-[13px] leading-snug">
        {anniversary ? (
          <>
            <span className="text-muted">Anniversary credits reset on </span>
            <span className="font-medium">
              {month} {day ?? 1}
            </span>
            {!day && <span className="text-muted">. Set the date you opened the card for the exact day.</span>}
          </>
        ) : (
          <span className="text-muted">
            {canGoBack
              ? "Earlier years go back to the date you opened the card."
              : "Had this card before this year? Set the date you opened it to fill in earlier years."}
          </span>
        )}
      </p>
      <label htmlFor={id} className="flex items-center gap-2 text-[13px] text-muted">
        Opened on
        <input
          id={id}
          type="date"
          aria-label={`Date you opened ${cardName}`}
          value={day ? userCard.openedOn : ""}
          max={localDate(new Date())}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={(e) => {
            const value = e.target.value;
            if (value) {
              // The browser lets a date past `max` be typed; refuse it here.
              const why = openedDateProblem(value, localDate(new Date()));
              if (why || e.target.validity.rangeOverflow) {
                setProblem(
                  why === "early"
                    ? "That date is too early. Enter the day the card was opened."
                    : "That date is in the future. Enter the day the card was opened.",
                );
                return;
              }
              setProblem(null);
              void setAnniversary(userCard.cardId, value);
            } else if (e.target.validity.badInput) {
              // A half-typed date reads empty but marks itself badInput.
              setProblem("Finish the date, or clear it.");
            } else {
              // The field's clear button sends an empty value: clear the date
              // so the field reads mm/dd/yyyy again (owner, 30 November 2026).
              setProblem(null);
              void clearOpenedDay(userCard.cardId);
            }
          }}
          className="h-8 rounded-control border border-line bg-surface px-2 text-[16px] md:text-[13px] text-ink tabular-nums transition-[border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
        />
      </label>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="w-full text-right text-[13px] text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}

/**
 * The years a card can show, newest first, one tap each. A radio group:
 * one tab stop, arrow keys move and choose, like the card switcher.
 */
function YearSwitcher({
  years,
  year,
  onSelect,
}: {
  years: number[];
  year: number;
  onSelect: (year: number) => void;
}) {
  const index = years.indexOf(year);
  const { onKeyDown, itemProps } = useRovingFocus(years.length, index, (i) => onSelect(years[i]));
  return (
    <div className="relative -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div role="radiogroup" aria-label="Year" onKeyDown={onKeyDown} className="flex w-max items-center gap-1.5">
        {years.map((y, i) => {
          const on = y === year;
          return (
            <button
              key={y}
              {...itemProps(i)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSelect(y)}
              className={cn(
                "h-8 shrink-0 rounded-control border px-3 text-[13px] font-medium tabular-nums",
                "transition-[background-color,border-color,color,transform] duration-[var(--cd-dur-press)] ease-out active:scale-[0.97]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                on ? "border-ink bg-ink text-surface" : "border-line text-muted hover:border-muted hover:text-ink",
              )}
            >
              {y}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Beside a past year's totals: what this view is for, and the way back. */
function PastYearNote({ year, onBack }: { year: number; onBack: () => void }) {
  return (
    <Widget title={`Filling in ${year}`}>
      <p className="text-sm leading-relaxed text-muted">
        Tick a box, or use Amounts, to record what you used. It saves like any other change, and this
        year&apos;s credits are not touched.
      </p>
      <Button variant="outline" size="sm" className="mt-4" onClick={onBack}>
        Back to {new Date().getFullYear()}
      </Button>
    </Widget>
  );
}

/**
 * Is the fee worth it? Credits recovered against the fee, as one bar.
 * Deliberately not a ring: this is a single ratio, and a bar reads as
 * "how far along" faster at a glance.
 */
function FeeBar({
  annualFee,
  creditsUsed,
}: {
  annualFee: number;
  creditsUsed: number;
}) {
  if (annualFee === 0) {
    return (
      <p className="text-sm text-muted">
        No annual fee, so every credit you use is straight profit.
      </p>
    );
  }

  const ratio = Math.min(1, creditsUsed / annualFee);
  const covered = ratio >= 1;
  const remaining = Math.max(0, annualFee - creditsUsed);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-sm">
          {covered ? (
            <>The {usd(annualFee)} fee is earned back.</>
          ) : (
            <>
              <span className="font-medium">{money(remaining)}</span>
              <span className="text-muted">
                {" "}
                of the {usd(annualFee)} fee still to earn back.
              </span>
            </>
          )}
        </p>
        {!covered && remaining > annualFee * 0.6 && (
          <WarningCircleIcon
            size={17}
            className="shrink-0 text-muted"
            aria-label="Well short of the fee"
          />
        )}
      </div>
      <div
        className="mt-2.5 h-2 w-full overflow-hidden rounded-pill bg-bg"
        role="img"
        aria-label={`${Math.round(ratio * 100)} percent of the annual fee recovered`}
      >
        {/* Scaled, not sized: width would relayout on every frame. The
            rounded ends squash slightly at small ratios, which at this
            height nobody can see. */}
        <div
          className={cn(
            "h-full origin-left rounded-pill transition-transform duration-[var(--cd-dur-panel)] ease-out",
            covered ? "bg-[var(--cd-mint-ink)]" : "bg-ink",
          )}
          style={{ transform: `scaleX(${Math.max(0.02, ratio)})` }}
        />
      </div>
      <p className="mt-2 text-[12px] text-muted">Estimates, not financial advice.</p>
    </div>
  );
}

function TrackerSkeleton() {
  return (
    <div aria-busy aria-live="polite" className="@container space-y-6">
      <span className="sr-only">Loading your tracker</span>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[150px] rounded-widget border border-line bg-surface" />
        ))}
      </div>
      <div className="h-[280px] rounded-widget border border-line bg-surface" />
    </div>
  );
}

/**
 * The Tracker's figures as roomy tiles (owner, 30 November 2026, after
 * the one-row strip cut "$1,841.05" short): two to a row, four only where
 * there is real width. The big number is whole dollars; the exact figure,
 * cents included, is on the line under it. Credits used carries the ring
 * at its corner, where it no longer squeezes the number; Points opens the
 * Points page.
 */
function SummaryStrip({
  label,
  used,
  available,
  assumed,
  soon,
  points,
  year = null,
}: {
  label: string;
  used: number;
  available: number;
  assumed: number;
  /** What resets soon with something left; null for a past year. */
  soon: Soon | null;
  points: { big: string; sub: string } | null;
  /** A past year being filled in; null for the current one. */
  year?: number | null;
}) {
  const when = year === null ? "this year" : `in ${year}`;
  const left = Math.max(0, available - used);
  const exact = (n: number) => !Number.isInteger(Math.round(n * 100) / 100);
  const whole = (n: number) => usd(Math.round(n));

  const cells: {
    key: string;
    label: string;
    big: React.ReactNode;
    sub: React.ReactNode;
    corner?: React.ReactNode;
    href?: string;
  }[] = [
    {
      key: "used",
      label: "Credits used",
      big: <CountUp value={used} format={whole} />,
      sub: (
        <>
          {exact(used) ? `${money(used)} of ${usd(available)}` : `of ${usd(available)}`}
          {assumed > 0 && <span className="block">including {money(assumed)} auto-filled</span>}
        </>
      ),
      corner: <ProgressRing value={available > 0 ? used / available : 0} size={34} thickness={4} />,
    },
    {
      key: "left",
      label: "Credits left",
      big: <CountUp value={left} format={whole} />,
      sub: exact(left) ? `${money(left)} ${when}` : when,
    },
  ];
  if (soon) {
    cells.push({
      key: "soon",
      label: "Resetting soon",
      big: soon.names.length ? whole(soon.left) : "Nothing",
      sub: soon.names.length ? (
        <span className="line-clamp-2">
          {soon.days !== null && (
            <span className="text-ink">
              {soon.days <= 0 ? "Resets today" : `${soon.days} ${soon.days === 1 ? "day" : "days"} left`}
              {": "}
            </span>
          )}
          {soon.names.join(", ")}
        </span>
      ) : (
        "in the next month"
      ),
    });
  }
  if (points) {
    cells.push({
      key: "points",
      label: "Points",
      big: points.big,
      sub: <span className="line-clamp-2">{points.sub}</span>,
      corner: (
        <ArrowUpRightIcon
          size={16}
          aria-hidden
          className="transition-transform duration-[var(--cd-dur-hover)] ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        />
      ),
      href: "/points",
    });
  }

  return (
    <section aria-label={label}>
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 @5xl:auto-cols-fr @5xl:grid-flow-col @5xl:grid-cols-none">
        {cells.map((c, i) => {
          const body = (
            <>
              <dt className="flex min-h-[34px] items-start justify-between gap-3 text-[13px] text-muted @xl:text-sm">
                <span className="pt-0.5">{c.label}</span>
                {c.corner && <span className="shrink-0">{c.corner}</span>}
              </dt>
              <dd className="mt-4 font-display text-[26px] leading-none tracking-[-0.035em] whitespace-nowrap tabular-nums @md:text-[30px] @xl:mt-6 @xl:text-[38px]">
                {c.big}
              </dd>
              <dd className="mt-2.5 text-[13px] leading-snug text-muted">{c.sub}</dd>
            </>
          );
          const cell = cn(
            "min-w-0 rounded-widget border border-line bg-surface p-4 shadow-soft @md:p-5 @xl:p-6",
            // An odd last tile spans the row until there is room for all.
            cells.length % 2 === 1 && i === cells.length - 1 && "col-span-2 @5xl:col-span-1",
          );
          return c.href ? (
            <Link
              key={c.key}
              href={c.href}
              aria-label={`Points: ${c.big}, ${points?.sub}. Open the Points page.`}
              className={cn(
                cell,
                "group block transition-[background-color,border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted hover:bg-panel",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              )}
            >
              {body}
            </Link>
          ) : (
            <div key={c.key} className={cell}>
              {body}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

const MONTHS_SHORT = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTHS_LONG = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Every credit across the year at once (owner, 28 November 2026): a row
 * per credit, January to December, each period a block. Used is ink, part
 * used half ink, missed (over and not used) red, the open period outlined,
 * the rest still to come. For spotting waste at a glance; ticking stays in
 * the list view.
 */
function YearGrid({
  credits,
  userCard,
  usage,
  year,
}: {
  credits: CardCredit[];
  userCard: UserCard;
  usage: CreditUsage;
  year: number | null;
}) {
  const todayIso = useToday();
  const now = todayIso ? new Date(`${todayIso}T12:00:00`) : null;
  const shownYear = year ?? (now ? now.getFullYear() : new Date(2026, 0, 1).getFullYear());
  const monthOf = (d: Date) => (d.getFullYear() - shownYear) * 12 + d.getMonth();

  return (
    <div className="mt-6">
      <div className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-end gap-x-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
        <span />
        <div className="grid grid-cols-12 gap-1 text-center text-[11px] text-muted">
          {MONTHS_LONG.map((m, i) => (
            <span key={m}>
              <span className="sm:hidden">{MONTHS_SHORT[i]}</span>
              <span className="max-sm:hidden">{m}</span>
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-2 space-y-1.5">
        {credits.map((credit) => {
          const state = creditStateIn(credit, userCard, usage, year);
          return (
            <li
              key={credit.id}
              className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]"
            >
              <span className="truncate text-[13px]">{credit.name}</span>
              <div className="grid h-7 grid-cols-12 gap-1">
                {state.windows.map((w, i) => {
                  const from = Math.max(0, monthOf(w.start));
                  const to = Math.min(12, monthOf(w.end) + (w.end.getDate() > 1 ? 1 : 0));
                  if (to <= from) return null;
                  const value = state.used[i] ?? 0;
                  const ended = state.offered[i] === false;
                  const over = now !== null && w.end.getTime() <= now.getTime();
                  const status = ended
                    ? "none"
                    : value >= credit.amount
                      ? "used"
                      : value > 0
                        ? "part"
                        : i === state.currentIndex && year === null
                          ? "open"
                          : over
                            ? "missed"
                            : "upcoming";
                  return (
                    <span
                      key={w.key}
                      title={`${w.label}: ${status === "used" ? "used" : status === "part" ? `${money(value)} of ${usd(credit.amount)}` : status === "missed" ? "not used" : status === "open" ? "open now" : status === "none" ? "ended" : "still to come"}`}
                      style={{ gridColumn: `${from + 1} / ${to + 1}` }}
                      className={cn(
                        "rounded-control transition-colors duration-[var(--cd-dur-hover)]",
                        status === "used" && "bg-ink",
                        status === "part" && "bg-ink/40",
                        status === "missed" && "border border-[var(--cd-danger)]/50 bg-[var(--cd-danger)]/15",
                        status === "open" && "border-2 border-ink",
                        status === "upcoming" && "border border-dashed border-line",
                        status === "none" && "bg-panel",
                      )}
                    />
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-muted">
        <Key className="bg-ink">Used</Key>
        <Key className="bg-ink/40">Part used</Key>
        <Key className="border border-[var(--cd-danger)]/50 bg-[var(--cd-danger)]/15">Missed</Key>
        <Key className="border-2 border-ink">Open now</Key>
        <Key className="border border-dashed border-line">To come</Key>
      </p>
    </div>
  );
}

function Key({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={cn("size-3 rounded-[3px]", className)} />
      {children}
    </span>
  );
}
