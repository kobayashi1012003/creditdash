"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckIcon, CursorIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import type { Card, CardCredit } from "@/data/types";
import { CardFace } from "@/components/ui/card-face";
import { CategoryIcon } from "@/components/ui/category-icon";
import { CATEGORY_LABELS } from "@/lib/categories";
import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { tourClock } from "@/lib/tour";

/**
 * The Wallet at work, for the home page (owner, 28 November 2026): a
 * pointer picks the Amex Gold from the Amex cards, adds it, opens it, and
 * the card's details scroll past what it earns, its credits and its perks.
 * Real catalog data and the app's own card faces. Shown, not used: inert,
 * pauses off screen, and under reduced motion holds on the open card.
 */

type Scene = "gallery" | "wallet" | "detail";

const EASE = [0.65, 0, 0.35, 1] as const;
const OUT = [0.23, 1, 0.32, 1] as const;
const PER_YEAR: Record<CardCredit["period"], number> = { monthly: 12, quarterly: 4, semiannual: 2, annual: 1 };
const PER: Record<CardCredit["period"], string> = {
  monthly: "a month",
  quarterly: "a quarter",
  semiannual: "twice a year",
  annual: "a year",
};

export function WalletDemo({ gallery, wallet }: { gallery: Card[]; wallet: Card[] }) {
  const reduce = useReducedMotion();
  const gold = gallery.find((c) => c.id === "amex-gold") ?? gallery[0];
  const [scene, setScene] = useState<Scene>(reduce ? "detail" : "gallery");
  const [picked, setPicked] = useState(false);
  const [scroll, setScroll] = useState(0);
  const [pointer, setPointer] = useState({ x: 0, y: 0, pressed: false, shown: false });
  const rootRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    const clock = tourClock(rootRef.current);
    const wait = clock.wait;

    const centre = (selector: string) => {
      const root = rootRef.current;
      const el = root?.querySelector(selector);
      if (!root || !el) return null;
      const r = root.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      return { x: e.left - r.left + e.width * 0.55, y: e.top - r.top + e.height * 0.6 };
    };

    const press = async (selector: string, act: () => void) => {
      const at = centre(selector);
      if (!at) return;
      setPointer((p) => ({ ...p, ...at, shown: true }));
      await wait(750);
      setPointer((p) => ({ ...p, pressed: true }));
      await wait(140);
      act();
      setPointer((p) => ({ ...p, pressed: false }));
      await wait(420);
    };

    const maxScroll = () => {
      const view = viewRef.current;
      const body = bodyRef.current;
      return view && body ? Math.max(0, body.scrollHeight - view.clientHeight) : 0;
    };

    (async () => {
      try {
        for (;;) {
          setScene("gallery");
          setPicked(false);
          setScroll(0);
          await wait(900);
          await press('[data-demo="gold"]', () => setPicked(true));
          await wait(300);
          await press('[data-demo="add"]', () => setScene("wallet"));
          await wait(1100);
          await press('[data-demo="wallet-gold"]', () => setScene("detail"));
          await wait(1200);
          setPointer((p) => ({ ...p, shown: false }));
          // Scroll the card's details: what it earns, then credits, then perks.
          const max = maxScroll();
          setScroll(Math.round(max * 0.5));
          await wait(2000);
          setScroll(max);
          await wait(2200);
          setScroll(0);
          await wait(900);
          await press('[data-demo="close"]', () => setScene("wallet"));
          await wait(1400);
          setPointer((p) => ({ ...p, shown: false }));
          await wait(500);
        }
      } catch (e) {
        if ((e as Error).message !== "stopped") console.error("wallet demo", e);
      }
    })();

    return () => clock.stop();
  }, [reduce]);

  const walletCards = [gold, ...wallet.filter((c) => c.id !== gold.id)];

  return (
    <div
      ref={rootRef}
      inert
      aria-hidden
      className="relative h-[440px] overflow-hidden rounded-widget border border-line bg-surface text-left shadow-[var(--cd-shadow-soft)] sm:h-[480px]"
    >
      {/* Scenes overlap as they cross-fade, so the frame is never empty. */}
      <AnimatePresence initial={false}>
        {scene === "gallery" && (
          <motion.div
            key="gallery"
            className="absolute inset-0 flex flex-col bg-surface p-5 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transform: "scale(0.98)" }}
            transition={{ duration: 0.35, ease: OUT }}
          >
            <p className="text-[15px] font-medium">Add your cards</p>
            <div className="mt-3 grid grid-cols-4 gap-1 rounded-inner bg-panel p-1 text-center text-[12px]">
              {["All", "Amex", "Chase", "Capital One"].map((t) => (
                <span
                  key={t}
                  className={cn("truncate rounded-control py-1.5", t === "Amex" ? "bg-surface font-medium shadow-[var(--cd-shadow-soft)]" : "text-muted")}
                >
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {gallery.map((card, i) => {
                const isGold = card.id === gold.id;
                const on = isGold && picked;
                return (
                  <div
                    key={card.id}
                    data-demo={isGold ? "gold" : undefined}
                    className={cn("relative", i >= 4 && "max-sm:hidden")}
                  >
                    <motion.div
                      animate={{ transform: on ? "scale(0.96)" : "scale(1)" }}
                      transition={{ duration: 0.3, ease: OUT }}
                      className={cn("rounded-[8px] transition-shadow duration-300", on && "shadow-[0_0_0_2px_var(--cd-surface),0_0_0_4px_var(--cd-text)]")}
                    >
                      <CardFace card={card} sizes="(max-width: 640px) 40vw, 160px" />
                    </motion.div>
                    <span
                      className={cn(
                        "absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-pill bg-ink text-bg transition-[opacity,transform] duration-300 ease-out",
                        on ? "scale-100 opacity-100" : "scale-75 opacity-0",
                      )}
                    >
                      <CheckIcon size={13} weight="bold" />
                    </span>
                    <p className="mt-1.5 truncate text-[12px] text-muted">{card.name}</p>
                  </div>
                );
              })}
            </div>
            {/* The add bar, once something is picked. */}
            <div
              className={cn(
                "absolute inset-x-5 bottom-5 flex items-center justify-between rounded-inner bg-ink px-4 py-3 text-bg transition-[opacity,transform] duration-500 ease-out sm:inset-x-6",
                picked ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
              )}
            >
              <span className="text-[13px]">1 card picked</span>
              <span data-demo="add" className="flex items-center gap-1.5 rounded-control bg-bg px-3 py-1.5 text-[13px] font-medium text-ink">
                <PlusIcon size={13} weight="bold" />
                Add 1 card
              </span>
            </div>
          </motion.div>
        )}

        {scene === "wallet" && (
          <motion.div
            key="wallet"
            className="absolute inset-0 bg-surface p-5 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: OUT }}
          >
            <p className="text-[15px] font-medium">Your wallet</p>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              {walletCards.map((card, i) => (
                <motion.div
                  key={card.id}
                  data-demo={i === 0 ? "wallet-gold" : undefined}
                  className={cn(i >= 2 && "max-sm:hidden")}
                  initial={i === 0 ? { opacity: 0, transform: "translateY(-14px) scale(0.96)" } : false}
                  animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
                  transition={{ duration: 0.7, delay: i === 0 ? 0.15 : 0, ease: OUT }}
                >
                  <CardFace card={card} sizes="(max-width: 640px) 42vw, 220px" />
                  <p className="mt-2 text-[13px] font-medium">{card.name}</p>
                  <p className="text-[12px] text-muted">{usd(card.annualFee)} a year</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {scene === "detail" && (
          <motion.div
            key="detail"
            className="absolute inset-0 flex flex-col bg-surface"
            initial={{ opacity: 0, transform: "translateY(24px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            exit={{ opacity: 0, transform: "translateY(16px)" }}
            transition={{ duration: 0.5, ease: OUT }}
          >
            <div className="flex items-center gap-4 border-b border-line p-5 sm:p-6">
              <CardFace card={gold} sizes="112px" className="w-24 shrink-0 sm:w-28" />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-medium">{gold.name}</p>
                <p className="text-[13px] text-muted">
                  {gold.issuer} · {usd(gold.annualFee)} a year
                </p>
              </div>
              <span data-demo="close" className="ml-auto grid size-8 shrink-0 place-items-center rounded-pill border border-line text-muted">
                <XIcon size={14} />
              </span>
            </div>
            <div ref={viewRef} className="relative min-h-0 flex-1 overflow-hidden">
              <motion.div
                ref={bodyRef}
                className="px-5 pt-5 pb-8 sm:px-6"
                animate={{ transform: `translateY(-${scroll}px)` }}
                transition={{ duration: 1.1, ease: EASE }}
              >
                <Heading>How it earns</Heading>
                <ul className="mt-2 divide-y divide-line">
                  {gold.earnRates.map((rate) => {
                    const best = Math.max(rate.multiplier, rate.boost?.multiplier ?? 0);
                    return (
                      <li key={rate.category} className="flex items-center gap-3 py-2.5">
                        <span className="grid size-8 place-items-center rounded-control bg-panel">
                          <CategoryIcon category={rate.category} size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px]">{CATEGORY_LABELS[rate.category]}</span>
                          {rate.boost && (
                            <span className="block truncate text-[12px] text-muted">
                              {rate.boost.where}, {rate.multiplier}x elsewhere
                            </span>
                          )}
                        </span>
                        <span className="font-display text-[22px] tracking-[-0.03em] tabular-nums">{best}x</span>
                      </li>
                    );
                  })}
                </ul>

                <Heading className="mt-6">Credits</Heading>
                <ul className="mt-2 divide-y divide-line">
                  {gold.credits.map((credit) => (
                    <li key={credit.id} className="flex items-baseline justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-[14px]">{credit.name}</span>
                        <span className="block text-[12px] text-muted">
                          {usd(credit.amount)} {PER[credit.period]}
                        </span>
                      </span>
                      <span className="text-[14px] font-medium tabular-nums">
                        {usd(credit.amount * PER_YEAR[credit.period])}
                      </span>
                    </li>
                  ))}
                </ul>

                <Heading className="mt-6">Perks</Heading>
                <ul className="mt-2 divide-y divide-line">
                  {(gold.perks ?? []).map((perk) => (
                    <li key={perk.id} className="py-2.5 text-[14px]">
                      {perk.name}
                    </li>
                  ))}
                </ul>
              </motion.div>
              {/* The fold: content passes under a soft edge. */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
        <CursorIcon size={24} weight="fill" className="text-ink" />
      </motion.div>
    </div>
  );
}

function Heading({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-[12px] font-medium text-muted", className)}>{children}</p>;
}
