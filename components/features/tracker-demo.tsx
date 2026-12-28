"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { CursorIcon } from "@phosphor-icons/react";
import { getCardsById } from "@/lib/catalog";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { demoDay, trackerDemoPlan } from "@/lib/demo-day";
import { useToday } from "@/lib/use-today";
import { CardFace } from "@/components/ui/card-face";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { DemoCreditHead, DemoTiles } from "@/components/features/demo-tiles";

/**
 * The Tracker page at work, for the Features page. A pointer presses a
 * month and slides along the row, ticking several at once, and the
 * summary tiles keep up as it goes. Drawn as the Tracker looks now (30
 * November 2026), from the app's own pieces (CheckmarkRow, CardFace, the
 * summary tiles) with sample credits. Anyone can
 * take over: pressing or sliding across the slots stops the tour.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The day drawn on the server, until the visitor's own date is known. */
const SERVER_DAY = "2026-11-26";

type Row = {
  name: string;
  amount: number;
  period: "monthly" | "semiannual";
  category: string;
};

const ROWS: Row[] = [
  { name: "Dining credit", amount: 10, period: "monthly", category: "dining" },
  { name: "Uber Cash", amount: 10, period: "monthly", category: "transit" },
  { name: "Resy credit", amount: 50, period: "semiannual", category: "dining" },
];

/** Ticked boxes are ink, as in the app since the 28 November redesign. */
const TINT = "var(--cd-text)";

// The home page's pace (owner, 6 November 2026): about half a second to
// travel, a held press long enough to see the glow, then one month at a time.
const MOVE_MS = 520;
const PRESS_MS = 650;
const STEP_MS = 420;
const REST_MS = 700;
const HOLD_MS = 2600;

const available = ROWS.reduce((sum, r) => sum + r.amount * (r.period === "monthly" ? 12 : 2), 0);

/** Starts again when the month changes, which is once, as the page wakes up. */
export function TrackerDemo() {
  const now = demoDay(useToday() || SERVER_DAY).month;
  return <Demo key={now} now={now} />;
}

function Demo({ now }: { now: number }) {
  const reduceMotion = useReducedMotion();
  const [used, setUsed] = useState(() => trackerDemoPlan(now).start);
  const [touring, setTouring] = useState(true);
  const [pointer, setPointer] = useState<{ x: number; y: number; pressed: boolean } | null>(null);
  /** The slot under the held press, which glows as the real Tracker's does. */
  const [held, setHeld] = useState<{ row: number; slot: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [gold, csr] = getCardsById(["amex-gold", "csr"]);

  const total = used.reduce((sum, row, r) => sum + row.reduce((a, v) => a + Math.min(v, ROWS[r].amount), 0), 0);

  const slotCentre = useCallback((row: number, slot: number) => {
    const panel = panelRef.current;
    const el = panel?.querySelector(`[data-row="${row}"] [data-slot="${slot}"]`);
    if (!panel || !el) return null;
    const p = panel.getBoundingClientRect();
    const s = el.getBoundingClientRect();
    return { x: s.left - p.left + s.width * 0.55, y: s.top - p.top + s.height * 0.55 };
  }, []);

  useEffect(() => {
    if (!touring || reduceMotion) return;
    let cancelled = false;
    let timer = 0;
    let visible = false;
    const wait = (ms: number) =>
      new Promise<void>((r) => {
        timer = window.setTimeout(r, ms);
      });
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    }, { threshold: 0.35 });
    if (panelRef.current) io.observe(panelRef.current);

    const fill = (row: number, slot: number) =>
      setUsed((u) => u.map((r, i) => (i === row ? r.map((v, s) => (s === slot ? ROWS[row].amount : v)) : r)));

    (async () => {
      while (!cancelled) {
        while (!cancelled && (!visible || document.hidden)) await wait(300);
        for (const [row, from, to] of trackerDemoPlan(now).strokes) {
          if (cancelled) return;
          const at = slotCentre(row, from);
          if (at) setPointer({ ...at, pressed: false });
          await wait(MOVE_MS);
          if (cancelled) return;
          // Press and hold, then slide along the row.
          setPointer((p) => (p ? { ...p, pressed: true } : p));
          setHeld({ row, slot: from });
          await wait(PRESS_MS);
          if (cancelled) return;
          fill(row, from);
          for (let s = from + 1; s <= to && !cancelled; s++) {
            const next = slotCentre(row, s);
            if (next) setPointer({ ...next, pressed: true });
            setHeld({ row, slot: s });
            await wait(STEP_MS);
            fill(row, s);
          }
          setHeld(null);
          setPointer((p) => (p ? { ...p, pressed: false } : p));
          await wait(REST_MS);
        }
        await wait(HOLD_MS);
        if (cancelled) return;
        setPointer(null);
        setHeld(null);
        setUsed(trackerDemoPlan(now).start);
        await wait(900);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      io.disconnect();
    };
  }, [touring, reduceMotion, slotCentre, now]);

  const toggle = (row: number, slot: number) => {
    setTouring(false);
    setPointer(null);
    setHeld(null);
    setUsed((u) =>
      u.map((r, i) =>
        i === row ? r.map((v, s) => (s === slot ? (v >= ROWS[row].amount ? 0 : ROWS[row].amount) : v)) : r,
      ),
    );
  };

  return (
    <div ref={panelRef} className="@container relative">
      {/* The card row, as on the Tracker: the chosen card lifted and
          underlined, the others stepped back. */}
      <div className="flex gap-3" aria-hidden>
        {[gold, csr].filter(Boolean).map((card, i) => (
          <span key={card.id} className="w-[96px] shrink-0">
            <span className={cn("block", i === 0 ? "-translate-y-1" : "opacity-50")}>
              <CardFace card={card} sizes="96px" />
            </span>
            <span className={cn("mt-1.5 block truncate text-[12px]", i === 0 ? "font-medium" : "text-muted")}>
              {card.name}
            </span>
            <span className={cn("mt-1 block h-0.5 rounded-pill", i === 0 ? "bg-ink" : "bg-transparent")} />
          </span>
        ))}
      </div>

      <DemoTiles className="mt-4" used={total} available={available} />

      <div className="mt-3 rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-5">
        <p className="font-display text-[20px] leading-tight">Amex Gold</p>
        <ul className="mt-4 space-y-5">
          {ROWS.map((r, row) => (
            <li key={r.name} data-row={row}>
              <DemoCreditHead
                name={r.name}
                category={r.category}
                per={r.period === "monthly" ? `${usd(r.amount)} a month` : `${usd(r.amount)} twice a year`}
                used={used[row].reduce((a, v) => a + v, 0)}
                available={r.amount * used[row].length}
              />
              <CheckmarkRow
                name={r.name}
                period={r.period}
                used={used[row]}
                amount={r.amount}
                tint={TINT}
                currentIndex={r.period === "monthly" ? now : now > 5 ? 1 : 0}
                slotLabel={(i) => `${r.name}, ${r.period === "monthly" ? MONTHS[i] : i === 0 ? "Jan to Jun" : "Jul to Dec"}`}
                caption={(i) => (r.period === "monthly" ? MONTHS[i] : i === 0 ? "Jan to Jun" : "Jul to Dec")}
                onToggle={(s) => toggle(row, s)}
                held={held?.row === row ? held.slot : undefined}
                className={
                  r.period === "monthly"
                    ? "grid grid-cols-[repeat(6,minmax(0,2.5rem))] gap-x-1.5 gap-y-3 @xl:grid-cols-[repeat(12,minmax(0,2.5rem))]"
                    : "grid max-w-xs grid-cols-2 gap-3"
                }
              />
            </li>
          ))}
        </ul>
      </div>

      {/* The pointer is decoration; the slots carry the state. */}
      {pointer && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 z-10 text-ink drop-shadow-[0_2px_3px_rgb(0_0_0/0.25)] transition-transform ease-[var(--cd-ease-in-out)]"
          style={{
            transform: `translate(${pointer.x}px, ${pointer.y}px) scale(${pointer.pressed ? 0.84 : 1})`,
            transitionDuration: `${pointer.pressed ? 280 : MOVE_MS}ms`,
          }}
        >
          <CursorIcon size={22} weight="fill" />
        </span>
      )}
    </div>
  );
}
