"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, useInView } from "motion/react";
import { CursorIcon } from "@phosphor-icons/react";
import type { Card } from "@/data/types";
import { CardFace } from "@/components/ui/card-face";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Switch } from "@/components/ui/switch";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/lib/use-media-query";

/**
 * The Tracker over a whole sample year (owner, 1 January 2027: it used to
 * follow today's date, so in January it ticked one box). A pointer presses
 * January and slides to December in one stroke, twice; then auto-fill is
 * switched on and marks the rest by itself. Press or slide on any box, or
 * use the switch, and the tour stops for good.
 *
 * The stroke is one animation along the measured centres of the boxes, and
 * a box fills as the pointer crosses into it, so nothing steps.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HALVES = ["Jan to Jun", "Jul to Dec"];

type Row = { name: string; amount: number; period: "monthly" | "semiannual" };
/** The Amex Gold's four credits. The first two are ticked by hand. */
const ROWS: Row[] = [
  { name: "Dining credit", amount: 10, period: "monthly" },
  { name: "Uber Cash", amount: 10, period: "monthly" },
  { name: "Dunkin' credit", amount: 7, period: "monthly" },
  { name: "Resy credit", amount: 50, period: "semiannual" },
];
const BY_HAND = [0, 1];
const AUTO = [2, 3];

const slots = (row: Row) => (row.period === "monthly" ? 12 : 2);
const empty = () => ROWS.map((r) => Array.from({ length: slots(r) }, () => false));
const filled = () => ROWS.map((r) => Array.from({ length: slots(r) }, () => true));
const sum = (ticked: boolean[][]) =>
  ticked.reduce((total, row, r) => total + row.filter(Boolean).length * ROWS[r].amount, 0);
const FULL = filled();
const AVAILABLE = sum(FULL);

const STROKE_S = 1.9;
const TRAVEL_S = 0.75;
const HOLD_MS = 4200;
const GLIDE = [0.45, 0, 0.1, 1] as const;
const STROKE_EASE = [0.4, 0, 0.3, 1] as const;

export function TrackerDemo({ card }: { card: Card }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(panelRef, { amount: 0.35 });
  // Not Motion's useReducedMotion: it answers during hydration, and this
  // demo draws a different year for it, which React then refuses.
  const reduce = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [ticked, setTicked] = useState(empty);
  const [auto, setAuto] = useState(false);
  const [touring, setTouring] = useState(true);
  const [pointer, setPointer] = useState<"hidden" | "shown" | "pressed">("hidden");

  const still = reduce && touring;
  const shown = still ? FULL : ticked;
  const autoOn = still || auto;
  const total = sum(shown);

  /** Marks the boxes up to `upTo` months of the given rows. */
  const fillTo = useCallback((rows: number[], upTo: number) => {
    setTicked((all) =>
      all.map((row, r) =>
        rows.includes(r) ? row.map((on, i) => on || i * (12 / row.length) < upTo) : row,
      ),
    );
  }, []);

  /** Runs a count from the first month to the last, filling rows as it goes. */
  const sweep = useCallback(
    (rows: number[], onProgress?: (at: number) => void) => {
      let reached = 0;
      fillTo(rows, 1);
      return animate(0, 11, {
        duration: STROKE_S,
        ease: STROKE_EASE,
        onUpdate: (at) => {
          onProgress?.(at);
          const now = Math.floor(at + 0.5);
          if (now > reached) {
            reached = now;
            fillTo(rows, now + 1);
          }
        },
      });
    },
    [fillTo],
  );

  useEffect(() => {
    if (!touring || reduce || !inView) return;
    let cancelled = false;
    let timer = 0;
    let running: { stop: () => void } | null = null;
    const wait = (ms: number) =>
      new Promise<void>((done) => {
        timer = window.setTimeout(done, ms);
      });
    const play = async (controls: ReturnType<typeof animate>) => {
      running = controls;
      await controls;
    };
    let x = 0;
    let y = 0;
    const place = (nx: number, ny: number) => {
      x = nx;
      y = ny;
      if (pointerRef.current) pointerRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const centres = (row: number) => {
      const panel = panelRef.current!.getBoundingClientRect();
      return [...panelRef.current!.querySelectorAll(`[data-row="${row}"] [data-slot]`)].map((el) => {
        const box = el.getBoundingClientRect();
        return [box.left - panel.left + box.width * 0.5, box.top - panel.top + box.height * 0.55];
      });
    };
    const travel = async (tx: number, ty: number) => {
      const [fx, fy] = [x, y];
      await play(
        animate(0, 1, { duration: TRAVEL_S, ease: GLIDE, onUpdate: (t) => place(fx + (tx - fx) * t, fy + (ty - fy) * t) }),
      );
    };

    (async () => {
      while (!cancelled) {
        setTicked(empty());
        setAuto(false);
        await wait(900);
        if (cancelled) return;
        const first = centres(0)[0];
        place(first[0] + 60, first[1] + 70);
        setPointer("shown");
        for (const row of BY_HAND) {
          const path = centres(row);
          await travel(path[0][0], path[0][1]);
          if (cancelled) return;
          setPointer("pressed");
          await wait(260);
          if (cancelled) return;
          await play(
            sweep([row], (at) => {
              const i = Math.min(path.length - 2, Math.floor(at));
              const t = at - i;
              place(path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t);
            }),
          );
          if (cancelled) return;
          setPointer("shown");
          await wait(260);
          if (cancelled) return;
        }
        const toggle = panelRef.current!.querySelector("[role=switch]")!.getBoundingClientRect();
        const panel = panelRef.current!.getBoundingClientRect();
        await travel(toggle.left - panel.left + toggle.width / 2, toggle.top - panel.top + toggle.height / 2);
        if (cancelled) return;
        setPointer("pressed");
        await wait(200);
        if (cancelled) return;
        setAuto(true);
        setPointer("shown");
        await wait(240);
        if (cancelled) return;
        setPointer("hidden");
        await play(sweep(AUTO));
        await wait(HOLD_MS);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      running?.stop();
      setPointer("hidden");
    };
  }, [touring, reduce, inView, sweep]);

  const toggleSlot = useCallback(
    (row: number, slot: number) => {
      if (still) setTicked(filled());
      setTouring(false);
      setTicked((all) => all.map((r, i) => (i === row ? r.map((on, x) => (x === slot ? !on : on)) : r)));
    },
    [still],
  );
  const switchAuto = (on: boolean) => {
    if (still) setTicked(filled());
    setTouring(false);
    setAuto(on);
    setTicked((all) => all.map((row, r) => (AUTO.includes(r) ? row.map(() => false) : row)));
    if (on) {
      if (reduce) fillTo(AUTO, 12);
      else sweep(AUTO);
    }
  };

  return (
    <div
      ref={panelRef}
      className="relative grid grid-cols-1 gap-4 rounded-widget bg-panel p-4 sm:p-7 lg:grid-cols-[minmax(0,7fr)_minmax(0,16fr)] lg:gap-7"
    >
      <Totals card={card} total={total} />

      <div className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-6">
        <ul className="space-y-6">
          {BY_HAND.map((r) => (
            <CreditLine key={ROWS[r].name} index={r} ticked={shown[r]} auto={false} onToggle={toggleSlot} />
          ))}
        </ul>
        <div className="my-6 flex items-center justify-between gap-4 border-y border-line py-4">
          <p className="text-[13px] leading-snug text-muted">
            <span className="block text-[15px] font-medium text-ink">Auto-fill</span>
            Marks a credit you always use as each period opens.{" "}
            <Link
              href="/pricing"
              className="rounded-control whitespace-nowrap text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              Part of Premium
            </Link>
          </p>
          <Switch
            aria-label="Auto-fill the last two credits"
            checked={autoOn}
            onCheckedChange={switchAuto}
            className="data-unchecked:bg-slot dark:data-unchecked:bg-slot"
          />
        </div>
        <ul className="space-y-6">
          {AUTO.map((r) => (
            <CreditLine key={ROWS[r].name} index={r} ticked={shown[r]} auto={autoOn} onToggle={toggleSlot} />
          ))}
        </ul>
      </div>

      {/* Decoration: the boxes carry the state. Moved by the stroke itself. */}
      <span
        ref={pointerRef}
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-10 text-ink transition-opacity duration-[var(--cd-dur-panel)] ease-out",
          pointer === "hidden" && "opacity-0",
        )}
      >
        <CursorIcon
          size={24}
          weight="fill"
          className={cn(
            "drop-shadow-[0_2px_3px_rgb(0_0_0/0.3)] transition-transform duration-[var(--cd-dur-pop)] ease-out [&_path]:stroke-surface [&_path]:[stroke-width:12px]",
            pointer === "pressed" && "scale-[0.84]",
          )}
        />
      </span>
    </div>
  );
}

/** The card and its two totals. Redrawn only when a total changes, not per box. */
const Totals = memo(function Totals({ card, total }: { card: Card; total: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:flex lg:flex-col">
      <div className="max-lg:hidden">
        <CardFace card={card} sizes="310px" />
        <p className="mt-3 text-[15px] font-medium">{card.name}</p>
      </div>
      <div className="lg:mt-auto">
        <p className="text-[13px] text-muted">Credits used</p>
        <p className="mt-2 font-display text-[40px] leading-none tracking-[-0.04em] sm:text-[56px]">
          <RollingNumber value={total} places={3} />
        </p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-pill bg-line">
          <div
            className="h-full origin-left rounded-pill bg-ink transition-transform duration-[var(--cd-dur-roll)] ease-out"
            style={{ transform: `scaleX(${total / AVAILABLE})` }}
          />
        </div>
        <p className="mt-2 text-[13px] text-muted">of {usd(AVAILABLE)} a year</p>
      </div>
      <div className="lg:mt-5 lg:border-t lg:border-line lg:pt-5">
        <p className="text-[13px] text-muted">Credits left</p>
        <p className="mt-2 font-display text-[40px] leading-none tracking-[-0.04em] text-muted lg:text-[28px]">
          <RollingNumber value={AVAILABLE - total} places={3} />
        </p>
      </div>
    </div>
  );
});

/** One credit's row. Memoised, so a stroke redraws the row it is on and no other. */
const CreditLine = memo(function CreditLine({
  index,
  ticked,
  auto,
  onToggle,
}: {
  index: number;
  ticked: boolean[];
  auto: boolean;
  onToggle: (row: number, slot: number) => void;
}) {
  const row = ROWS[index];
  const monthly = row.period === "monthly";
  return (
    <li data-row={index}>
      <div className="mb-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[18px] leading-tight tracking-[-0.02em]">{row.name}</p>
          <p className="mt-0.5 text-[13px] text-muted">
            {usd(row.amount)} {monthly ? "a month" : "twice a year"}
          </p>
        </div>
        <p className="shrink-0 text-[13px] text-muted">
          <span className="text-ink">{usd(ticked.filter(Boolean).length * row.amount)}</span> of{" "}
          {usd(row.amount * slots(row))}
        </p>
      </div>
      <CheckmarkRow
        name={`${row.name}, sample`}
        period={row.period}
        used={ticked.map((on) => (on ? row.amount : 0))}
        amount={row.amount}
        assumed={() => auto}
        slotLabel={(i) => (monthly ? MONTHS[i] : HALVES[i])}
        caption={(i) => (monthly ? MONTHS[i] : HALVES[i])}
        onToggle={(slot) => onToggle(index, slot)}
        fluid={monthly}
        className={
          monthly ? "grid grid-cols-6 gap-x-1.5 gap-y-2.5 sm:grid-cols-12 sm:gap-x-2" : "grid grid-cols-2 gap-2"
        }
      />
    </li>
  );
});
