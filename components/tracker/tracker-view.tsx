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
import { cardAnnualCreditValue, creditState, creditStateIn, liveCredits } from "@/lib/credits";
import { daysUntilReset, trackerYears } from "@/lib/credits/reset";
import { useToday } from "@/lib/use-today";
import { longDate, money, monthName, pointsValue, pts, usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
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
import { Button } from "@/components/ui/button";

/** Which card the Tracker last showed, in this browser. */

/** The app's ease-out curve (--cd-ease-out), for Motion, which takes numbers. */
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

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

  // The last card shown, if it is still in the wallet. With one card there
  // is nothing to choose between, so it opens straight on it.
  const selected =
    entries.find((e) => e.card.id === storedId) ?? (entries.length === 1 ? entries[0] : null);

  if (!selected) {
    return <ChooseCard entries={entries} usage={usage} onChoose={setStoredId} />;
  }

  const { card, userCard } = selected;
  // History by year (lib/credits/reset.ts). null is what runs now; a past
  // year is offered back to the year the card was opened.
  const thisYear = new Date().getFullYear();
  const years = trackerYears(userCard.openedOn);
  const year = pickedYear !== null && pickedYear !== thisYear && years.includes(pickedYear) ? pickedYear : null;
  // Hidden credits leave the totals as well as the list: hiding one says
  // it is not worth tracking. A past year keeps credits that ended later.
  const { shown } = arrangeCredits(
    liveCredits(card.credits, year === null ? new Date() : new Date(year, 0, 1)),
    userCard.prefs,
  );
  const states = shown.map((credit) => ({
    credit,
    state: creditStateIn(credit, userCard, usage, year),
  }));
  const available = states.reduce((s, x) => s + x.state.available, 0);
  const used = states.reduce((s, x) => s + x.state.usedTotal, 0);
  // Three different kinds of money, kept apart (owner, 6 November 2026):
  // used (auto-filled periods included, said so), and what is left. Auto-fill
  // is the user's own choice to count a credit as used, so it is not asked
  // to be confirmed (owner, 7 November 2026).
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
    .map((x) => ({
      ...x,
      days: daysUntilReset({
        period: x.credit.period,
        resetBasis: x.credit.resetBasis,
        anniversaryMonth: userCard.anniversaryMonth,
        anniversaryDay: userCard.anniversaryDay,
      }),
    }))
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99));

  const balance = balances.find((b) => b.program === card.program);

  return (
    // Container, not viewport: how much room these widgets get depends on
    // whether the calculator panel is docked, which no breakpoint knows.
    <div className="@container min-w-0 space-y-6">
      {entries.length > 1 && (
        <CardSwitcher entries={entries} selectedId={card.id} onSelect={setStoredId} />
      )}

      {years.length > 1 && <YearSwitcher years={years} year={year ?? thisYear} onSelect={(y) => setPickedYear(y === thisYear ? null : y)} />}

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
          used={used}
          available={available}
          assumed={assumed}
          expiring={year === null ? expiring : null}
          points={
            year === null && !isCashBack(card.program) && balance && balance.balance > 0
              ? {
                  count: pts(balance.balance),
                  dollars: pointsValue(balance.balance, valuations[card.program] ?? 1),
                  program: PROGRAM_LABELS[card.program],
                }
              : null
          }
        />
        {year !== null && <PastYearNote year={year} onBack={() => setPickedYear(null)} />}

        <CardCredits card={card} userCard={userCard} usage={usage} year={year} canGoBack={years.length > 1} />
        </>
        )}
      </motion.div>
    </div>
  );
}

/**
 * The first visit: which card to look at. The cards arrive one after
 * another, a few frames apart, so the choice reads as a hand of cards to
 * pick from rather than a page that has loaded.
 */
function ChooseCard({
  entries,
  usage,
  onChoose,
}: {
  entries: WalletEntry[];
  usage: CreditUsage;
  onChoose: (cardId: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <section aria-labelledby="choose-card" className="@container min-w-0">
      <h2 id="choose-card" className="font-display text-2xl leading-tight">
        Which card do you want to track?
      </h2>
      <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-muted">
        Each card&apos;s credits, fee and points show on their own. You can switch cards at any
        time.
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 @2xl:grid-cols-3">
        {entries.map(({ card, userCard }, i) => {
          const value = cardAnnualCreditValue(card);
          const used = liveCredits(card.credits).reduce(
            (s, c) => s + creditState(c, userCard, usage).usedTotal,
            0,
          );
          return (
            <motion.li
              key={card.id}
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, transform: "translateY(10px) scale(0.97)" }
              }
              animate={
                reduceMotion ? { opacity: 1 } : { opacity: 1, transform: "translateY(0px) scale(1)" }
              }
              transition={{ duration: 0.26, delay: Math.min(i, 8) * 0.045, ease: EASE_OUT }}
              className="min-w-0"
            >
              <button
                type="button"
                onClick={() => onChoose(card.id)}
                className="block w-full rounded-inner text-left transition-transform duration-[var(--cd-dur-press)] ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
              >
                <CardFace card={card} interactive priority={i < 2} sizes="(max-width: 768px) 45vw, 240px" />
                <span className="mt-2.5 block truncate text-[15px] font-medium">
                  {userCard.nickname ?? card.name}
                </span>
                <span className="block text-[13px] text-muted">
                  {value === 0 ? "No credits" : `${money(used)} of ${usd(value)} used`}
                </span>
              </button>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * One row of small cards above the stats, one tap to change. A radio group:
 * one tab stop, arrow keys move and choose. It scrolls sideways on a phone
 * rather than wrapping, so it stays one line however many cards there are.
 */
function CardSwitcher({
  entries,
  selectedId,
  onSelect,
}: {
  entries: WalletEntry[];
  selectedId: string;
  onSelect: (cardId: string) => void;
}) {
  const index = entries.findIndex((e) => e.card.id === selectedId);
  const { onKeyDown, itemProps } = useRovingFocus(entries.length, index, (i) =>
    onSelect(entries[i].card.id),
  );
  return (
    <div className="-mx-4 overflow-x-auto px-4 pt-2 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0.5">
      <div
        role="radiogroup"
        aria-label="Card to track"
        onKeyDown={onKeyDown}
        className="flex w-max gap-4"
      >
        {entries.map(({ card, userCard }, i) => {
          const on = card.id === selectedId;
          return (
            <button
              key={card.id}
              {...itemProps(i)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onSelect(card.id)}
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
                <CardFace card={card} sizes="(max-width: 640px) 104px, 132px" />
              </span>
              <span
                className={cn(
                  "mt-2 block truncate text-[13px] transition-colors duration-[var(--cd-dur-hover)]",
                  on ? "font-medium text-ink" : "text-muted",
                )}
              >
                {userCard.nickname ?? card.name}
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
        })}
      </div>
    </div>
  );
}

function CardCredits({
  card,
  userCard,
  usage,
  year,
  canGoBack,
}: {
  card: Card;
  userCard: UserCard;
  usage: CreditUsage;
  /** A past year, or null for what runs now. */
  year: number | null;
  /** Whether earlier years exist yet, for the Opened on hint. */
  canGoBack: boolean;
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

      <OpenedField
        userCard={userCard}
        cardName={userCard.nickname ?? card.name}
        anniversary={card.credits.some((c) => c.resetBasis === "anniversary")}
        canGoBack={canGoBack}
      />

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
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-inner bg-bg px-3.5 py-2.5">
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
          onChange={(e) => {
            if (e.target.value) void setAnniversary(userCard.cardId, e.target.value);
          }}
          className="h-8 rounded-control border border-line bg-surface px-2 text-[16px] md:text-[13px] text-ink tabular-nums transition-[border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
        />
      </label>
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
      <div className="grid gap-5 @md:grid-cols-2 @3xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[164px] rounded-widget border border-line bg-surface" />
        ))}
      </div>
      <div className="h-[280px] rounded-widget border border-line bg-surface" />
    </div>
  );
}

/**
 * The Tracker's figures in one row (owner, 28 November 2026): large
 * numbers in place of three widgets of sentences, the cells sharing the
 * width evenly. Used carries the ring (how much of the year's credits is
 * taken) and the card's total; Points opens the Points page.
 */
function SummaryStrip({
  used,
  available,
  assumed,
  expiring,
  points,
}: {
  used: number;
  available: number;
  assumed: number;
  /** Credits closing soon with something left; null for a past year. */
  expiring: { credit: { id: string; name: string; amount: number }; state: { used: number[]; currentIndex: number }; days: number | null }[] | null;
  points: { count: string; dollars: number; program: string } | null;
}) {
  const soon = expiring ?? [];
  const soonLeft = soon.reduce((sum, x) => sum + x.credit.amount - (x.state.used[x.state.currentIndex] ?? 0), 0);
  const soonDays = soon.reduce<number | null>((min, x) => (x.days === null ? min : min === null ? x.days : Math.min(min, x.days)), null);

  const cells: { key: string; label: string; big: React.ReactNode; sub: React.ReactNode; ring?: number; href?: string }[] = [
    {
      key: "used",
      label: "Used",
      big: <CountUp value={used} />,
      sub: (
        <>
          of {usd(available)}
          {assumed > 0 && <>, including {money(assumed)} auto-filled</>}
        </>
      ),
      ring: available > 0 ? used / available : 0,
    },
    {
      key: "left",
      label: "Still available",
      big: <CountUp value={Math.max(0, available - used)} />,
      sub: "this year",
    },
  ];
  if (expiring) {
    cells.push({
      key: "soon",
      label: "Resetting soon",
      big: soon.length ? money(soonLeft) : "Nothing",
      sub: soon.length ? (
        <span className="block truncate">
          {soonDays !== null && <span className="text-ink">{soonDays} {soonDays === 1 ? "day" : "days"} left · </span>}
          {soon.map((x) => x.credit.name).join(", ")}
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
      big: points.count,
      sub: (
        <span className="block truncate">
          about {usd(points.dollars)} · {points.program}
        </span>
      ),
      href: "/points",
    });
  }

  return (
    <section
      aria-label="This card at a glance"
      className="overflow-hidden rounded-widget border border-line bg-line shadow-soft"
    >
      <dl className="grid grid-cols-2 gap-px @3xl:auto-cols-fr @3xl:grid-flow-col @3xl:grid-cols-none">
        {cells.map((c, i) => {
          const body = (
            <>
              <dt className="flex items-center justify-between text-[13px] text-muted">
                {c.label}
                {c.href && <ArrowUpRightIcon size={14} aria-hidden className="transition-transform duration-[var(--cd-dur-hover)] ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />}
              </dt>
              <dd className="mt-2 flex items-center gap-3">
                {c.ring !== undefined && <ProgressRing value={c.ring} size={40} thickness={5} />}
                <span className="truncate font-display text-[28px] leading-none tracking-[-0.035em] tabular-nums sm:text-[34px]">
                  {c.big}
                </span>
              </dd>
              <dd className="mt-2 text-[13px] leading-snug text-muted">{c.sub}</dd>
            </>
          );
          const cell = cn(
            "min-w-0 bg-surface p-5 sm:p-6",
            // An odd last cell spans the row on a narrow screen.
            cells.length % 2 === 1 && i === cells.length - 1 && "max-@3xl:col-span-2",
          );
          return c.href ? (
            <Link
              key={c.key}
              href={c.href}
              aria-label={`Points: ${points?.count}, about ${usd(points?.dollars ?? 0)}. Open the Points page.`}
              className={cn(
                cell,
                "group block transition-colors duration-[var(--cd-dur-hover)] ease-out hover:bg-panel",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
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
