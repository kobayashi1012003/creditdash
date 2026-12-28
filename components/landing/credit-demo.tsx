"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { CursorIcon } from "@phosphor-icons/react";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { creditDemoPlan, demoDay } from "@/lib/demo-day";
import { useToday } from "@/lib/use-today";
import { DemoCreditHead, DemoTiles } from "@/components/features/demo-tiles";

/**
 * The Tracker at work: a pointer ticks off this year's three monthly
 * credits one by one and the running total keeps up. Drawn as the Tracker
 * looks now (30 November 2026): the summary tiles, then the card's credits
 * with ink boxes. Clicking any slot takes over and
 * stops the tour. Sample data, labelled as such on the page.
 */

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
/** The day drawn on the server, until the visitor's own date is known. */
const SERVER_DAY = "2026-10-15";
/** The Amex Gold's three monthly credits. */
const ROWS = [
  { name: "Dining credit", amount: 10, category: "dining" },
  { name: "Uber Cash", amount: 10, category: "transit" },
  { name: "Dunkin' credit", amount: 7, category: "dining" },
] as const;

/** Ticked boxes are ink, as in the app since the 28 November redesign. */
const TINT = "var(--cd-text)";

const start = (now: number): number[][] =>
  creditDemoPlan(now).through.map((through, row) =>
    Array.from({ length: 12 }, (_, i) => (i < through ? ROWS[row].amount : 0)),
  );

const MOVE_MS = 520;
const PRESS_MS = 160;
const REST_MS = 420;
const HOLD_MS = 2600;

/** Starts again when the month changes, which is once, as the page wakes up. */
export function CreditDemo() {
  const now = demoDay(useToday() || SERVER_DAY).month;
  return <Demo key={now} now={now} />;
}

function Demo({ now }: { now: number }) {
  const reduceMotion = useReducedMotion();
  const [used, setUsed] = useState(() => start(now));
  const [touring, setTouring] = useState(true);
  const [pointer, setPointer] = useState<{ x: number; y: number; pressed: boolean } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const total = used.flat().reduce((a, b) => a + b, 0);
  const available = ROWS.reduce((sum, r) => sum + r.amount * 12, 0);

  const slotCentre = useCallback((row: number, month: number) => {
    const panel = panelRef.current;
    const slot = panel?.querySelector(`[data-row="${row}"] [data-slot="${month}"]`);
    if (!panel || !slot) return null;
    const p = panel.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    return { x: s.left - p.left + s.width * 0.55, y: s.top - p.top + s.height * 0.55 };
  }, []);

  useEffect(() => {
    if (!touring || reduceMotion) return;
    let cancelled = false;
    let timer = 0;
    const wait = (ms: number) =>
      new Promise<void>((r) => {
        timer = window.setTimeout(r, ms);
      });

    const panel = panelRef.current;
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    }, { threshold: 0.4 });
    if (panel) io.observe(panel);

    (async () => {
      while (!cancelled) {
        while (!cancelled && (!visible || document.hidden)) await wait(300);
        for (const [row, month] of creditDemoPlan(now).steps) {
          if (cancelled) return;
          const at = slotCentre(row, month);
          if (at) setPointer({ ...at, pressed: false });
          await wait(MOVE_MS);
          if (cancelled) return;
          setPointer((p) => (p ? { ...p, pressed: true } : p));
          setUsed((u) => u.map((r, i) => (i === row ? r.map((v, m) => (m === month ? ROWS[row].amount : v)) : r)));
          await wait(PRESS_MS);
          setPointer((p) => (p ? { ...p, pressed: false } : p));
          await wait(REST_MS);
        }
        await wait(HOLD_MS);
        if (cancelled) return;
        setPointer(null);
        setUsed(start(now));
        await wait(900);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, [touring, reduceMotion, slotCentre, now]);

  const toggle = (row: number, month: number) => {
    setTouring(false);
    setPointer(null);
    setUsed((u) =>
      u.map((r, i) =>
        i === row
          ? r.map((v, m) => (m === month ? (v >= ROWS[row].amount ? 0 : ROWS[row].amount) : v))
          : r,
      ),
    );
  };

  return (
    <div ref={panelRef} className="relative">
      <DemoTiles used={total} available={available} />

      <div className="mt-3 rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-display text-[20px] leading-tight">Amex Gold</p>
          <p className="text-[13px] text-muted">Resets on the 1st</p>
        </div>
        <ul className="mt-4 space-y-5">
          {ROWS.map((r, row) => (
            <li key={r.name} data-row={row}>
              <DemoCreditHead
                name={r.name}
                category={r.category}
                per={`${usd(r.amount)} a month`}
                used={used[row].reduce((a, v) => a + v, 0)}
                available={r.amount * 12}
              />
              <CheckmarkRow
                name={r.name}
                period="monthly"
                used={used[row]}
                amount={r.amount}
                tint={TINT}
                currentIndex={now}
                slotLabel={(i) => `${r.name}, ${MONTHS[i]}`}
                caption={(i) => MONTHS[i].slice(0, 3)}
                onToggle={(m) => toggle(row, m)}
                fluid
                className="grid grid-cols-6 gap-x-1.5 gap-y-2.5 sm:grid-cols-12 sm:gap-x-1"
              />
            </li>
          ))}
        </ul>
      </div>

      {/* The pointer is decoration; the slots themselves carry the state. */}
      {pointer && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 text-ink drop-shadow-[0_2px_3px_rgb(0_0_0/0.25)] transition-transform ease-[var(--cd-ease-in-out)]"
          style={{
            transform: `translate(${pointer.x}px, ${pointer.y}px) scale(${pointer.pressed ? 0.82 : 1})`,
            transitionDuration: `${pointer.pressed ? PRESS_MS / 2 : MOVE_MS}ms`,
          }}
        >
          <CursorIcon size={22} weight="fill" className={cn("text-ink")} />
        </span>
      )}
    </div>
  );
}
