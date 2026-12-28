"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import {
  CursorIcon,
  LightningIcon,
  MagnifyingGlassIcon,
  NotepadIcon,
  PencilSimpleIcon,
  PlusIcon,
  SlidersHorizontalIcon,
} from "@phosphor-icons/react";
import type { Card, CardCredit } from "@/data/types";
import { NAV } from "@/lib/nav";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { resetPhrase } from "@/lib/credits";
import { creditTint } from "@/lib/tracker-prefs";
import { money, usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { demoDay, heroUsed } from "@/lib/demo-day";
import { useToday } from "@/lib/use-today";
import { tourClock } from "@/lib/tour";
import { Wordmark } from "@/components/shell/wordmark";
import { PageHeader } from "@/components/shell/page-header";
import { Widget } from "@/components/ui/widget";
import { Button } from "@/components/ui/button";
import { CardFace } from "@/components/ui/card-face";
import { EarnChip } from "@/components/ui/earn-chip";
import { CategoryIcon } from "@/components/ui/category-icon";
import { ProgressRing } from "@/components/ui/progress-ring";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { CreditConditions } from "@/components/ui/credit-conditions";
import { CategoryBar } from "@/components/wallet/category-bar";
import { Tick } from "@/components/wallet/add-card-sheet";

/**
 * The app, drawn at desktop size (1280 by 800) for the laptop in the home
 * page's hero (owner, 28 November 2026): the same sidebar, header, widgets
 * and rows as the real Wallet and Tracker, built from the app's own
 * components and copying the classes of the ones that need the data store.
 *
 * Once the lid is open a pointer uses it: picks the Amex Gold and the
 * Sapphire Reserve from the empty Wallet's catalog, adds them, opens the
 * Tracker, and ticks off this month's credits. Sample data, said so on the
 * page; the laptop marks it inert. Pauses off screen and in a hidden tab.
 *
 * On a phone (`zoom` above 1) the whole screen would be too small to read,
 * so a camera shows part of it close up and moves with the pointer.
 */

export const SCREEN_W = 1280;
export const SCREEN_H = 800;

type Scene = "gallery" | "wallet" | "tracker";

const EASE = [0.65, 0, 0.35, 1] as const;
const OUT = [0.23, 1, 0.32, 1] as const;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The day drawn on the server, until the visitor's own date is known. */
const SERVER_DAY = "2026-11-26";
type Day = ReturnType<typeof demoDay>;
/** The point the camera centres on, in the screen's own pixels. */
type Point = { x: number; y: number };
/** The start of the page's content, clear of the sidebar: where a scene opens. */
const CONTENT_START: Point = { x: 470, y: 170 };

/** The camera's transform: `at` centred, without showing past an edge. */
function cameraTransform(at: Point, zoom: number): string {
  const shift = (centre: number, size: number) => Math.min(0, Math.max(size - size * zoom, size / 2 - centre * zoom));
  return `translate(${shift(at.x, SCREEN_W)}px, ${shift(at.y, SCREEN_H)}px) scale(${zoom})`;
}
const COUNT: Record<CardCredit["period"], number> = { monthly: 12, quarterly: 4, semiannual: 2, annual: 1 };
const TABS = ["All", "Amex", "Chase", "Citi", "Capital One", "Bilt", "BofA", "Discover", "US Bank", "Wells Fargo"];
const SHORT: Record<string, string> = { "American Express": "Amex" };
const ANNIVERSARY = { anniversaryMonth: 1 };

/** The Gold's year so far, before the pointer ticks this month. */
function startUsage(card: Card, day: Day): number[][] {
  return card.credits.map((credit, i) => {
    const through = heroUsed(credit.period, i, day.month, day.half);
    return Array.from({ length: COUNT[credit.period] }, (_, j) => (j < through ? credit.amount : 0));
  });
}

/** The three best rates a card earns, boosts included, as the Wallet shows them. */
function topRates(card: Card) {
  return card.earnRates
    .filter((r) => r.category !== "other")
    .map((r) => ({ r, best: Math.max(r.multiplier, r.boost?.multiplier ?? 0) }))
    .sort((a, b) => b.best - a.best)
    .slice(0, 3);
}

/** Starts again when the day changes, which is once, as the page wakes up. */
export function TrackerScreen(props: { cards: Card[]; playing: boolean; zoom?: number }) {
  const today = useToday() || SERVER_DAY;
  return <Screen key={today} {...props} today={today} />;
}

function Screen({
  cards,
  playing,
  today,
  zoom = 1,
}: {
  cards: Card[];
  playing: boolean;
  today: string;
  zoom?: number;
}) {
  const day = demoDay(today);
  const now = day.month;
  const gold = cards.find((c) => c.id === "amex-gold") ?? cards[0];
  const reserve = cards.find((c) => c.id === "csr") ?? cards[1];
  const [scene, setScene] = useState<Scene>("tracker");
  const [picked, setPicked] = useState<string[]>([]);
  const [used, setUsed] = useState(() => startUsage(gold, day));
  const [scroll, setScroll] = useState(0);
  const [pointer, setPointer] = useState({ x: 900, y: 600, pressed: false, shown: false });
  const [camera, setCamera] = useState<Point>(CONTENT_START);
  const rootRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  // Read by the running tour, which must not restart when the page resizes.
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    if (!playing) return;
    const clock = tourClock(rootRef.current);
    const wait = clock.wait;

    // Measured against the camera's layer, so its zoom cancels out.
    const centre = (selector: string) => {
      const root = cameraRef.current;
      const el = root?.querySelector(selector);
      if (!root || !el) return null;
      const r = root.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      const s = r.width / SCREEN_W;
      return { x: (e.left - r.left + e.width * 0.5) / s, y: (e.top - r.top + e.height * 0.55) / s };
    };

    const press = async (selector: string, act: () => void) => {
      const at = centre(selector);
      if (!at) return;
      setPointer((p) => ({ ...p, ...at, shown: true }));
      setCamera(at);
      await wait(750);
      setPointer((p) => ({ ...p, pressed: true }));
      await wait(140);
      act();
      setPointer((p) => ({ ...p, pressed: false }));
      await wait(420);
    };

    /** Close up only: move to a part of the page and stay to read it. */
    const look = async (at: Point | null, ms: number) => {
      if (zoomRef.current === 1 || !at) return;
      setCamera(at);
      await wait(ms);
    };
    /** Where a credit's row starts: its name, at the left. */
    const rowStart = (row: number): Point | null => {
      const at = centre(`[data-tour="row-${row}"]`);
      return at && { x: CONTENT_START.x, y: at.y };
    };

    const tick = (row: number, slot: number) =>
      setUsed((all) => all.map((u, i) => (i !== row ? u : u.map((v, j) => (j === slot ? gold.credits[i].amount : v)))));

    (async () => {
      try {
        for (;;) {
          // The empty Wallet: the catalog.
          setScene("gallery");
          setPicked([]);
          setUsed(startUsage(gold, day));
          setScroll(0);
          setCamera(CONTENT_START);
          await wait(900);
          await press(`[data-tour="pick-${gold.id}"]`, () => setPicked([gold.id]));
          await press(`[data-tour="pick-${reserve.id}"]`, () => setPicked([gold.id, reserve.id]));
          await wait(250);
          await press('[data-tour="add"]', () => setScene("wallet"));
          await look(centre('[data-tour="held"]'), 700);
          await wait(1500);
          // Off to the Tracker.
          await press('[data-tour="nav-/tracker"]', () => setScene("tracker"));
          await look({ x: CONTENT_START.x, y: 300 }, 900);
          await wait(1200);
          setPointer((p) => ({ ...p, shown: false }));
          setScroll(300);
          await wait(1100);
          await look(rowStart(0), 1300);
          await press(`[data-tour="row-0"] [data-slot="${now}"]`, () => tick(0, now));
          await look(rowStart(1), 1300);
          await press(`[data-tour="row-1"] [data-slot="${now}"]`, () => tick(1, now));
          await wait(900);
          setPointer((p) => ({ ...p, shown: false }));
          setScroll(0);
          setCamera({ x: CONTENT_START.x, y: 300 });
          await wait(2600);
        }
      } catch {
        // Stopped.
      }
    })();
    return () => clock.stop();
    // The cards never change on this page, and a new day remounts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const active = scene === "tracker" ? "/tracker" : "/wallet";
  const yearTotal = gold.credits.reduce((s, c) => s + c.amount * COUNT[c.period], 0);
  const usedTotal = used.reduce((s, u) => s + u.reduce((a, b) => a + b, 0), 0);

  return (
    <div
      ref={rootRef}
      className="cd-light relative overflow-hidden bg-bg text-left text-ink"
      style={{ width: SCREEN_W, height: SCREEN_H }}
    >
      <motion.div
        ref={cameraRef}
        className="absolute inset-0 origin-top-left"
        initial={false}
        animate={{ transform: cameraTransform(camera, zoom) }}
        transition={{ duration: playing ? 0.8 : 0, ease: EASE }}
      >
      {/* Sidebar: the real one's markup. */}
      <aside className="absolute inset-y-0 left-0 flex w-[232px] flex-col border-r border-line bg-bg px-4 py-6">
        <span className="mb-8 inline-flex w-fit px-2">
          <Wordmark className="h-[26px]" />
        </span>
        <ul className="flex flex-col gap-1">
          {NAV.map(({ href, label, Icon }) => {
            const on = href === active;
            return (
              <li key={href}>
                <span
                  data-tour={`nav-${href}`}
                  className={cn(
                    "flex items-center gap-3 rounded-inner px-3 py-2.5 text-[15px] transition-[background-color,color] duration-300",
                    on ? "bg-panel font-medium text-ink" : "text-muted",
                  )}
                >
                  <Icon size={20} weight={on ? "fill" : "regular"} />
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto rounded-inner border border-line bg-surface px-3 py-2.5">
          <p className="truncate text-[13px] font-medium">Alex</p>
          <p className="mt-0.5 flex items-center gap-1 text-[12px] leading-snug font-medium text-ink">
            <LightningIcon size={13} weight="fill" aria-hidden className="text-butter-ink" />
            Premium
          </p>
        </div>
      </aside>

      {/* Content column, as the app layout draws it at this width. */}
      <div className="absolute inset-y-0 right-0 left-[232px] overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.div
            key={scene === "gallery" ? "wallet-empty" : scene}
            className="absolute inset-0 bg-bg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: OUT }}
          >
            <motion.div
              className="mx-auto w-full max-w-[1200px] px-10 pt-10 pb-16"
              animate={{ transform: `translateY(-${scene === "tracker" ? scroll : 0}px)` }}
              transition={{ duration: 1, ease: EASE }}
            >
              {scene === "gallery" && <Gallery catalog={cards} picked={picked} />}
              {scene === "wallet" && <Wallet cards={[gold, reserve]} />}
              {scene === "tracker" && (
                <Tracker day={day} gold={gold} reserve={reserve} used={used} usedTotal={usedTotal} yearTotal={yearTotal} />
              )}
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* The catalog's add bar, pinned to the foot of the screen. */}
        <div
          className={cn(
            "absolute inset-x-10 bottom-0 flex items-center justify-between gap-3 rounded-t-widget border border-b-0 border-line bg-surface/95 px-7 py-4 transition-[opacity,transform] duration-500 ease-out",
            scene === "gallery" && picked.length > 0 ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
          )}
        >
          <p className="text-[13px] text-muted">
            {picked.length} {picked.length === 1 ? "card" : "cards"} picked
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" tabIndex={-1}>
              Clear picks
            </Button>
            <Button data-tour="add" tabIndex={-1}>
              <PlusIcon size={16} weight="bold" />
              Add {picked.length} {picked.length === 1 ? "card" : "cards"}
            </Button>
          </div>
        </div>
      </div>

      {/* The pointer, in the screen's own pixels. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-10 origin-top-left drop-shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
        initial={false}
        animate={{
          transform: `translate(${pointer.x}px, ${pointer.y}px) scale(${pointer.pressed ? 0.86 : 1})`,
          opacity: pointer.shown ? 1 : 0,
        }}
        transition={{
          transform: pointer.pressed ? { duration: 0.12, ease: "easeOut" } : { duration: 0.7, ease: EASE },
          opacity: { duration: 0.3 },
        }}
      >
        <CursorIcon size={30} weight="fill" className="text-ink" />
      </motion.div>
      </motion.div>
    </div>
  );
}

/** The empty Wallet: "Pick the cards you carry." */
function Gallery({ catalog, picked }: { catalog: Card[]; picked: string[] }) {
  const bankOf = (id: string) => {
    const issuer = catalog.find((c) => c.id === id)?.issuer ?? "";
    return SHORT[issuer] ?? issuer;
  };
  const pickedAt = (bank: string) => picked.filter((id) => bankOf(id) === bank).length;
  return (
    <>
      <PageHeader search={false} titleAs="p" title="Wallet" description="The cards you carry, and which one to reach for." />
      <section className="rounded-widget border border-line bg-surface shadow-soft">
        <div className="border-b border-line px-7 pt-6 pb-5">
          <h2 className="font-display text-[30px] leading-[1.1] tracking-[-0.03em]">Pick the cards you carry.</h2>
          <div className="relative mt-5 grid grid-cols-5 gap-1.5 pt-2">
            {TABS.map((t) => {
              const n = t === "All" ? 0 : pickedAt(t);
              return (
                <span
                  key={t}
                  className={cn(
                    "relative flex h-10 items-center justify-center rounded-control border px-2 text-[13px] font-medium",
                    t === "All" ? "border-ink bg-ink text-surface" : "border-line text-muted",
                  )}
                >
                  {t}
                  <span
                    className={cn(
                      "absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-pill bg-destructive px-1 text-[11px] leading-none font-semibold text-surface tabular-nums ring-2 ring-surface transition-[opacity,transform] duration-300 ease-out",
                      n > 0 ? "scale-100 opacity-100" : "scale-75 opacity-0",
                    )}
                  >
                    {n || ""}
                  </span>
                </span>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="relative flex h-9 w-64 items-center rounded-inner border border-line pl-8 text-[13px] text-muted">
              <MagnifyingGlassIcon size={15} className="absolute left-2.5" />
              Search cards
            </span>
            <Chip>No annual fee</Chip>
            {CATEGORIES.filter((c) => c !== "other" && c !== "transit" && c !== "streaming").map((c) => (
              <Chip key={c}>
                <CategoryIcon category={c} size={14} />
                {CATEGORY_LABELS[c]}
              </Chip>
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-4 gap-x-5 gap-y-6 px-7 py-6">
          {catalog.map((card) => {
            const on = picked.includes(card.id);
            return (
              <li key={card.id} className="min-w-0" data-tour={`pick-${card.id}`}>
                <span
                  className={cn(
                    "relative block rounded-card outline-2 outline-offset-3 transition-[outline-color] duration-300 ease-out",
                    on ? "outline-[var(--cd-mint-ink)]" : "outline-transparent",
                  )}
                >
                  <CardFace card={card} sizes="220px" />
                  <span className={cn("absolute top-2 right-2 transition-opacity duration-200", on ? "opacity-100" : "opacity-0")}>
                    <Tick on={on} />
                  </span>
                </span>
                <span className="mt-2.5 block text-[15px] leading-snug font-medium">{card.name}</span>
                <span className="block text-[13px] text-muted">
                  {SHORT[card.issuer] ?? card.issuer}, {usd(card.annualFee)} a year
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line px-3 text-[13px] text-muted">
      {children}
    </span>
  );
}

/** The Wallet with cards in it. */
function Wallet({ cards }: { cards: Card[] }) {
  return (
    <>
      <PageHeader
        search={false}
        titleAs="p"
        title="Wallet"
        description="The cards you carry, and which one to reach for."
        action={
          <Button variant="accent" tabIndex={-1}>
            <PlusIcon size={16} weight="bold" />
            Add cards
          </Button>
        }
      />
      <section className="rounded-widget border border-line bg-surface p-6 shadow-soft">
        <div className="mb-4 flex items-baseline justify-between">
          <p className="text-[15px] font-medium">Use which card?</p>
          <p className="text-[13px] text-muted">Hide</p>
        </div>
        <CategoryBar value={null} onChange={() => {}} compact />
        <span className="relative mt-4 flex h-10 w-[360px] items-center rounded-inner border border-line pl-9 text-[14px] text-muted">
          <MagnifyingGlassIcon size={15} className="absolute left-3" />
          Or search a store, like CVS
        </span>
      </section>
      <div className="mt-8 flex items-center justify-between text-[13px] text-muted">
        <p>{cards.length} cards</p>
        <p className="flex gap-6">
          <span>Sort</span>
          <span>Filter</span>
          <span className="flex items-center gap-1.5">
            <PencilSimpleIcon size={14} />
            Edit
          </span>
        </p>
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-x-5 gap-y-7">
        {cards.map((card, i) => {
          const rates = topRates(card);
          const where = [...new Set(rates.map(({ r }) => r.boost?.where).filter(Boolean))];
          return (
            <motion.li
              key={card.id}
              data-tour={i === 0 ? "held" : undefined}
              initial={{ opacity: 0, transform: "translateY(-12px) scale(0.97)" }}
              animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
              transition={{ duration: 0.7, delay: 0.1 + i * 0.12, ease: OUT }}
            >
              <CardFace card={card} sizes="300px" />
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <p className="text-[15px] font-medium">{card.name}</p>
                <p className="text-[13px] text-muted">{usd(card.annualFee)} a year</p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {rates.map(({ r, best }) => (
                  <EarnChip
                    key={r.category}
                    category={r.category}
                    multiplier={best}
                    where={r.boost && best > r.multiplier ? r.boost.where : undefined}
                  />
                ))}
              </div>
              {where.length > 0 && <p className="mt-2 text-[12px] text-muted">* {where[0]}</p>}
            </motion.li>
          );
        })}
      </ul>
    </>
  );
}

/** The Tracker on the Gold. */
function Tracker({
  day,
  gold,
  reserve,
  used,
  usedTotal,
  yearTotal,
}: {
  day: Day;
  gold: Card;
  reserve: Card;
  used: number[][];
  usedTotal: number;
  yearTotal: number;
}) {
  const monthly = gold.credits
    .map((credit, i) => ({ credit, left: credit.amount - (used[i][day.month] ?? 0) }))
    .filter(({ credit }) => credit.period === "monthly");
  const toEarn = Math.max(0, gold.annualFee - usedTotal);
  const daysLeft = `${day.daysLeft} ${day.daysLeft === 1 ? "day" : "days"} left`;
  return (
    <>
      <PageHeader
        search={false}
        titleAs="p"
        title="Tracker"
        description="What each card gives back, and how much of it you have taken."
        action={
          <span className="flex items-center gap-1.5 text-[13px] text-muted">
            <NotepadIcon size={15} />
            Notes
          </span>
        }
      />
      <div className="space-y-6">
        <div className="flex gap-2 py-1">
          {[gold, reserve].map((card, i) => (
            <span
              key={card.id}
              className={cn(
                "flex items-center gap-2.5 rounded-inner border py-1.5 pr-3.5 pl-1.5",
                i === 0 ? "border-ink bg-surface" : "border-line",
              )}
            >
              <span className="w-12 shrink-0">
                <CardFace card={card} sizes="48px" />
              </span>
              <span className={cn("text-[14px]", i === 0 ? "font-medium" : "text-muted")}>{card.name}</span>
            </span>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-5">
          <Widget title="Credits this year">
            <div className="flex items-center gap-x-5">
              <ProgressRing value={usedTotal / yearTotal} size={96} label={`${Math.round((usedTotal / yearTotal) * 100)}%`} />
              <dl className="min-w-0 space-y-1.5 text-sm leading-snug">
                <div>
                  <dd className="text-2xl leading-none tabular-nums">
                    <Count value={usedTotal} />
                  </dd>
                  <dd className="mt-1 text-muted">used</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted">Still available</dt>
                  <dd className="tabular-nums">
                    {money(Math.max(0, yearTotal - usedTotal))} of {usd(yearTotal)}
                  </dd>
                </div>
              </dl>
            </div>
          </Widget>
          <Widget title="Resetting soon">
            <ul className="space-y-2.5">
              {monthly.map(({ credit, left }) => (
                <li key={credit.id} className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{credit.name}</p>
                    <p className="truncate text-[13px] text-muted">{daysLeft}</p>
                  </div>
                  <span className={cn("shrink-0 text-sm tabular-nums transition-colors duration-300", left === 0 && "text-muted")}>
                    {money(left)}
                  </span>
                </li>
              ))}
            </ul>
          </Widget>
          <Widget title="Points">
            <p className="text-2xl leading-none tabular-nums">about $1,140</p>
            <p className="mt-1.5 text-sm leading-snug text-muted">
              Estimated value of 114,000 Amex Membership Rewards, at 1.0¢ a point. Not money recovered.
            </p>
          </Widget>
        </div>

        <Widget
          title={gold.name}
          action={
            <div className="flex items-center gap-3">
              <p className="text-sm tabular-nums text-muted">
                {money(usedTotal)} of {usd(yearTotal)}
              </p>
              <Button variant="outline" size="sm" tabIndex={-1}>
                <SlidersHorizontalIcon size={15} />
                Customize
              </Button>
            </div>
          }
        >
          <div>
            <p className="text-sm">
              {toEarn > 0 ? (
                <>
                  <span className="font-medium">{money(toEarn)}</span>
                  <span className="text-muted"> of the {usd(gold.annualFee)} fee still to earn back.</span>
                </>
              ) : (
                <span className="font-medium">The fee is earned back.</span>
              )}
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-pill bg-panel">
              <div
                className="h-full origin-left rounded-pill bg-ink transition-transform duration-700 ease-out"
                style={{ transform: `scaleX(${Math.min(1, usedTotal / gold.annualFee)})` }}
              />
            </div>
            <p className="mt-2 text-[12px] text-muted">Estimates, not financial advice.</p>
          </div>

          <ul className="mt-6 space-y-6">
            {gold.credits.map((credit, r) => (
              <li key={credit.id} data-tour={`row-${r}`}>
                <div className="mb-2.5 flex items-baseline justify-between gap-x-4">
                  <div className="min-w-0">
                    <p className="text-[15px]">
                      {credit.name} <CreditConditions credit={credit} className="ml-1" />
                    </p>
                    <p className="text-[13px] text-muted">
                      {usd(credit.amount)} {resetPhrase(credit, ANNIVERSARY, day.date)}
                      {credit.period === "monthly" && (used[r][day.month] ?? 0) < credit.amount && (
                        <>
                          {". "}
                          <span className="text-ink">{daysLeft}</span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-[13px] tabular-nums text-muted">
                      {money(used[r].reduce((a, b) => a + b, 0))} of {usd(credit.amount * COUNT[credit.period])}
                    </p>
                    <span className="flex items-center gap-1.5 text-[13px] text-muted">
                      <PencilSimpleIcon size={14} />
                      Amounts
                    </span>
                  </div>
                </div>
                <CheckmarkRow
                  name={credit.name}
                  period={credit.period}
                  used={used[r]}
                  amount={credit.amount}
                  tint={creditTint(credit, undefined)}
                  currentIndex={credit.period === "monthly" ? day.month : credit.period === "semiannual" ? day.half : 0}
                  caption={(i) =>
                    credit.period === "monthly"
                      ? MONTHS[i]
                      : credit.period === "semiannual"
                        ? i === 0
                          ? "Jan to Jun"
                          : "Jul to Dec"
                        : "Jan to Dec"
                  }
                  className={
                    credit.period === "monthly"
                      ? "grid grid-cols-[repeat(12,minmax(0,2.5rem))] gap-x-1.5 gap-y-3"
                      : "grid max-w-xs grid-cols-2 gap-3"
                  }
                />
              </li>
            ))}
          </ul>
        </Widget>
      </div>
    </>
  );
}

/** A figure that counts to its new value instead of jumping. */
function Count({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => money(Math.round(v * 100) / 100));
  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.6, ease: OUT });
    return () => controls.stop();
  }, [mv, value]);
  return <motion.span>{text}</motion.span>;
}
