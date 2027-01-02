"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInView } from "motion/react";
import type { Card, CardCredit, Program } from "@/data/types";
import { CARDS, getCard } from "@/data/cards.seed";
import { isCashBack } from "@/data/programs";
import { awardVsCash, cardWorth, spendWorth } from "@/lib/calculators/engine";
import type { Category } from "@/lib/categories";
import { annualValue, liveCredits } from "@/lib/credits";
import { cents, money, usd } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media-query";
import { DEFAULT_VALUATION_MAP } from "@/lib/valuations";
import { cn } from "@/lib/cn";
import { CardFace } from "@/components/ui/card-face";
import { Segmented } from "@/components/ui/segmented";
import { CardSelect, NumberField, ProgramSelect } from "@/components/calculators/fields";
import {
  AwardResult,
  CountStepper,
  RENEWS,
  SpendField,
  SpendResult,
  UNIT,
  WorthSummary,
} from "@/components/calculators/results";

const TABS = ["Is this card worth it?", "Award vs cash", "What is my spend worth?"];
const SAMPLE_CARD = "amex-gold";
const valueOf = (program: Program) => DEFAULT_VALUATION_MAP[program] ?? 1;

/**
 * The app's three calculators, shortened to fit one panel: the same fields,
 * steppers and answers (fields.tsx, results.tsx) and the same engine, filled
 * with a sample and free to change. They share a grid cell, so the panel
 * keeps its height between tabs.
 */
export function CalculatorDemo() {
  const [tab, setTab] = useState(0);
  const panels = [<Worth key="worth" active={tab === 0} />, <Award key="award" />, <Spend key="spend" />];
  return (
    <div className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-8">
      <Segmented label="Calculator" options={TABS} selected={tab} onSelect={setTab} stack className="bg-panel" />
      <div className="mt-7 grid">
        {panels.map((panel, i) => (
          <div
            key={TABS[i]}
            inert={i !== tab}
            className={cn(
              "min-w-0 [grid-area:1/1] transition-opacity duration-[var(--cd-dur-panel)] ease-out",
              i !== tab && "opacity-0",
            )}
          >
            {panel}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Fields on the left, the answer on the right, as on the Calculators page. */
function Layout({
  blurb,
  fields,
  answer,
  program,
  card,
}: {
  blurb: string;
  fields: ReactNode;
  answer: ReactNode;
  program?: Program;
  /** The card being worked on, shown under the answer where there is room. */
  card?: Card;
}) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-muted">{blurb}</p>
      <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-6 lg:grid-cols-2">
        <div className="min-w-0">{fields}</div>
        <div className="min-w-0 max-lg:order-first lg:sticky lg:top-24 lg:self-start">
          {answer}
          {program && !isCashBack(program) && (
            <p className="mt-2 text-[12px] text-muted">CreditDash default, {cents(valueOf(program))} a point.</p>
          )}
          {card && (
            <div key={card.id} className="mx-auto mt-10 max-w-[250px] animate-in text-center fade-in duration-500 max-lg:hidden">
              <CardFace card={card} sizes="250px" />
              <p className="mt-4 text-[15px] font-medium">{card.name}</p>
              <p className="mt-0.5 text-[13px] text-muted">
                {card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** How many credits the short version lists. */
const SHOWN = 4;
const largest = (credits: CardCredit[]) =>
  liveCredits(credits)
    .sort((a, b) => annualValue(b) - annualValue(a))
    .slice(0, SHOWN);

/** Periods a year on offer, fewer for a credit that starts or ends partway. */
const periodsIn = (c: CardCredit) => Math.round(annualValue(c) / c.amount);

const FILL_MS = 750;

function Worth({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [cardId, setCardId] = useState(SAMPLE_CARD);
  const [used, setUsed] = useState<Record<string, number>>({});
  const [filling, setFilling] = useState(true);
  const card = getCard(cardId)!;
  const credits = largest(card.credits);
  const more = liveCredits(card.credits).length - credits.length;

  // The sample fills itself in once, a credit at a time, so the bar is seen
  // crossing the fee. Any change by hand ends it.
  const next = filling ? credits.find((c) => used[c.id] === undefined) : undefined;
  useEffect(() => {
    if (!next || !inView || !active) return;
    const timer = window.setTimeout(
      () => setUsed((all) => ({ ...all, [next.id]: periodsIn(next) })),
      still ? 0 : FILL_MS,
    );
    return () => window.clearTimeout(timer);
  }, [next, inView, active, still]);

  const result = cardWorth(
    card.annualFee,
    credits.map((c) => ({
      id: c.id,
      name: c.name,
      max: c.amount * periodsIn(c),
      used: (used[c.id] ?? 0) * c.amount,
    })),
    0,
  );

  return (
    <div ref={ref}>
      <Layout
        blurb="Whether the benefits you would actually use cover the annual fee."
        card={card}
        answer={<WorthSummary result={result} unused={[]} />}
        fields={
          <>
            <CardSelect
              label="Card"
              wallet={[]}
              include={(c) => c.annualFee > 0 && liveCredits(c.credits).length > 0}
              value={cardId}
              onChange={(id) => {
                setFilling(false);
                setUsed({});
                setCardId(id);
              }}
            />
            <ul className="mt-5 divide-y divide-line">
              {credits.map((c) => (
                <li key={c.id} className="py-3.5 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[14px] leading-snug font-medium">{c.name}</p>
                      <p className="mt-0.5 text-[12px] leading-snug text-muted">
                        {money(c.amount)} {RENEWS[c.period]}
                      </p>
                    </div>
                    <span className="shrink-0 pt-0.5 text-[14px]">
                      {money(Math.round((used[c.id] ?? 0) * c.amount * 100) / 100)}
                    </span>
                  </div>
                  <CountStepper
                    name={c.name}
                    unit={UNIT[c.period]}
                    count={periodsIn(c)}
                    value={used[c.id] ?? 0}
                    onValue={(v) => {
                      setFilling(false);
                      setUsed((all) => ({ ...all, [c.id]: v }));
                    }}
                  />
                </li>
              ))}
            </ul>
            {more > 0 && (
              <p className="border-t border-line pt-3 text-[12px] text-muted">
                The {SHOWN} largest shown. The app counts {more} more, and the perks.
              </p>
            )}
          </>
        }
      />
    </div>
  );
}

function Award() {
  const [program, setProgram] = useState<Program>("amex-mr");
  const [cash, setCash] = useState<number | null>(720);
  const [points, setPoints] = useState<number | null>(30_000);
  const [fees, setFees] = useState<number | null>(6);
  const cpp = valueOf(program);
  const result = awardVsCash({ cashPrice: cash, points, fees, rewardsForgone: 0, valuation: cpp });
  return (
    <Layout
      blurb="Should this booking go on points or on a card?"
      program={program}
      answer={<AwardResult result={result} program={program} cpp={cpp} />}
      fields={
        <div className="space-y-4">
          <ProgramSelect label="Points program" tracked={[]} value={program} onChange={setProgram} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField kind="money" label="Cash price" value={cash} onValue={setCash} />
            <NumberField kind="points" label="Points needed" value={points} onValue={setPoints} />
          </div>
          <NumberField kind="money" label="Taxes and fees on the award" value={fees} onValue={setFees} />
        </div>
      }
    />
  );
}

function Spend() {
  const [cardId, setCardId] = useState(SAMPLE_CARD);
  const [spend, setSpend] = useState<Partial<Record<Category, number | null>>>({ dining: 7200, groceries: 6000 });
  const card = getCard(cardId) ?? CARDS[0];
  const cash = isCashBack(card.program);
  const entered = Object.fromEntries(Object.entries(spend).filter(([, v]) => v)) as Partial<Record<Category, number>>;
  const result = spendWorth(card, entered, "year", valueOf(card.program));
  return (
    <Layout
      blurb="The points a card earns on your spending, and what they are worth."
      program={card.program}
      card={card}
      answer={<SpendResult result={result} cash={cash} />}
      fields={
        <>
          <CardSelect label="Card" wallet={[]} value={cardId} onChange={setCardId} />
          <ul className="mt-5 divide-y divide-line">
            {result.rows
              .filter((row) => ["dining", "groceries", "flights", "hotels"].includes(row.category))
              .map((row) => (
                <SpendField
                  key={row.category}
                  row={row}
                  cash={cash}
                  value={spend[row.category] ?? null}
                  onValue={(v) => setSpend((all) => ({ ...all, [row.category]: v }))}
                />
              ))}
          </ul>
        </>
      }
    />
  );
}
