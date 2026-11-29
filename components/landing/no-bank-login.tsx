"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { BankIcon, CalendarBlankIcon, CreditCardIcon, IdentificationCardIcon, LockKeyIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { tourClock } from "@/lib/tour";

/**
 * The privacy section's picture (owner, 28 November 2026): a bank sign-in
 * being filled in, struck through with a red refusal mark, and beside it
 * the other things CreditDash never asks for, each struck the same way as
 * it scrolls into view. Says with a picture what used to be a list.
 * Decorative: the heading and the list's labels carry the meaning.
 */

const EASE = [0.23, 1, 0.32, 1] as const;
const USER = "alex.morgan";
const PASSWORD_LENGTH = 12;

/** A red circle with a slash, drawn stroke by stroke. */
function Refusal({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("text-[var(--cd-danger)]", className)} aria-hidden>
      <motion.circle
        cx="24"
        cy="24"
        r="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={{ duration: on ? 0.45 : 0.2, ease: EASE }}
      />
      <motion.line
        x1="10"
        y1="10"
        x2="38"
        y2="38"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={{ duration: on ? 0.3 : 0.2, delay: on ? 0.35 : 0, ease: EASE }}
      />
    </svg>
  );
}

export function NoBankLogin() {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState(reduce ? USER.length : 0);
  const [dots, setDots] = useState(reduce ? PASSWORD_LENGTH : 0);
  const [refused, setRefused] = useState(Boolean(reduce));

  useEffect(() => {
    if (reduce) return;
    const clock = tourClock(rootRef.current);
    (async () => {
      try {
        for (;;) {
          setRefused(false);
          setTyped(0);
          setDots(0);
          await clock.wait(700);
          for (let i = 1; i <= USER.length; i++) {
            setTyped(i);
            await clock.wait(70);
          }
          await clock.wait(250);
          for (let i = 1; i <= PASSWORD_LENGTH; i++) {
            setDots(i);
            await clock.wait(55);
          }
          await clock.wait(450);
          setRefused(true);
          await clock.wait(3200);
        }
      } catch {
        // Stopped.
      }
    })();
    return () => clock.stop();
  }, [reduce]);

  return (
    <div ref={rootRef} aria-hidden className="grid gap-4 sm:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      {/* The bank sign-in, refused. */}
      <div className="relative overflow-hidden rounded-widget border border-line bg-surface p-6">
        <motion.div
          animate={{ opacity: refused ? 0.35 : 1, filter: refused ? "blur(1.5px)" : "blur(0px)" }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-control bg-panel">
              <BankIcon size={18} />
            </span>
            <span className="text-[15px] font-medium">Sign in to your bank</span>
          </div>
          <div className="mt-6 space-y-3">
            <Field label="Username">
              {USER.slice(0, typed)}
              {!refused && typed < USER.length && <span className="ml-px inline-block h-4 w-px translate-y-0.5 bg-ink" />}
            </Field>
            <Field label="Password">
              <span className="tracking-[0.2em]">{"•".repeat(dots)}</span>
            </Field>
            <div className="rounded-control bg-ink py-2.5 text-center text-[14px] font-medium text-bg">Sign in</div>
          </div>
        </motion.div>
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center">
            <Refusal on={refused} className="size-24" />
            <motion.p
              className="mt-3 text-[14px] font-medium"
              initial={false}
              animate={{ opacity: refused ? 1 : 0, transform: refused ? "translateY(0px)" : "translateY(6px)" }}
              transition={{ duration: 0.4, delay: refused ? 0.5 : 0, ease: EASE }}
            >
              CreditDash never asks.
            </motion.p>
          </div>
        </div>
      </div>

      {/* Everything else it never asks for. */}
      <ul className="grid gap-3">
        {[
          { label: "Card number", value: "•••• •••• •••• 4821", Icon: CreditCardIcon },
          { label: "Expiry date", value: "•• / ••", Icon: CalendarBlankIcon },
          { label: "Security code", value: "•••", Icon: LockKeyIcon },
          { label: "Social Security number", value: "•••-••-••••", Icon: IdentificationCardIcon },
        ].map(({ label, value, Icon }, i) => (
          <Tile key={label} label={label} value={value} Icon={Icon} index={i} />
        ))}
      </ul>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-[12px] text-muted">{label}</p>
      <div className="flex h-10 items-center rounded-control border border-line bg-bg px-3 text-[14px]">{children}</div>
    </div>
  );
}

function Tile({
  label,
  value,
  Icon,
  index,
}: {
  label: string;
  value: string;
  Icon: typeof CreditCardIcon;
  index: number;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const on = seen || Boolean(reduce);
  return (
    <li ref={ref} className="flex items-center gap-3 rounded-widget border border-line bg-surface p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-control bg-panel text-muted">
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-muted">{label}</span>
        <motion.span
          className="block truncate text-[14px] tabular-nums line-through decoration-[var(--cd-danger)] decoration-2"
          initial={false}
          animate={{ opacity: on ? 0.45 : 1 }}
          transition={{ duration: 0.4, delay: on ? 0.25 + index * 0.18 : 0 }}
        >
          {value}
        </motion.span>
      </span>
      <RefusalDelayed on={on} delay={index * 180} />
    </li>
  );
}

function RefusalDelayed({ on, delay }: { on: boolean; delay: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(() => setShown(true), delay);
    return () => window.clearTimeout(t);
  }, [on, delay]);
  return <Refusal on={shown} className="size-7 shrink-0" />;
}
