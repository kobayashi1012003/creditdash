"use client";

import { useRef, useState } from "react";
import { CheckIcon, LightningIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { PERIOD_COUNT, type CreditPeriod } from "@/data/types";

/** What a credit's slots are, for the group's spoken name. */
const SLOTS: Record<CreditPeriod, string> = {
  monthly: "12 months",
  quarterly: "4 quarters",
  semiannual: "2 half-years",
  annual: "1 year",
};

type CheckmarkRowProps = {
  /** The credit's name, so a screen reader hears which one the slots are. */
  name: string;
  period: CreditPeriod;
  /** One entry per period slot: how much of the credit was used. */
  used: number[];
  /** Full value of one period's credit. */
  amount: number;
  /** Category ink, used for the filled state. */
  tint?: string;
  onToggle?: (index: number) => void;
  /** Ringed so the period in progress is findable at a glance. */
  currentIndex?: number;
  /** Labels each slot for screen readers, e.g. "January". */
  slotLabel?: (index: number) => string;
  /** Short visible text under each slot, e.g. "Jan" or "Jan to Jun". */
  caption?: (index: number) => string;
  /** Periods that open after a limited-time credit ends: shown, not usable. */
  ended?: (index: number) => boolean;
  /** Slots fill a grid cell instead of a fixed 32px, so a row can be laid
   *  out as one deliberate line at any width. */
  fluid?: boolean;
  /** Slots ticked by auto-fill: striped with a lightning mark, not solid. */
  assumed?: (index: number) => boolean;
  /** Glow this slot as if pressed and held. Lets a demo show the hold. */
  held?: number;
  className?: string;
};

/**
 * One slot per period: twelve for monthly, four for quarterly, two for
 * semi-annual, one for annual. A slot is full, partly used (filled from the
 * bottom in proportion), or untouched.
 *
 * Press a slot and slide across its neighbours to set them all the same
 * way: starting on an empty slot fills, starting on a full one clears. On a
 * phone this is press and slide sideways; a vertical swipe still scrolls
 * the page, so a scroll that starts on a slot changes nothing.
 */
export function CheckmarkRow({
  name,
  period,
  used,
  amount,
  tint = "var(--cd-text)",
  onToggle,
  currentIndex = -1,
  slotLabel,
  caption,
  ended,
  fluid = false,
  assumed,
  held,
  className,
}: CheckmarkRowProps) {
  const count = PERIOD_COUNT[period];
  const groupRef = useRef<HTMLDivElement>(null);
  // The press in progress. The first slot is only changed once the press
  // ends or slides to another slot, so a cancelled press (the page took
  // the gesture to scroll) leaves everything as it was.
  const drag = useRef<{ start: number; fill: boolean; applied: boolean; seen: Set<number> } | null>(
    null,
  );

  // The slot under a held press: it glows, so it is clear the press has
  // taken and a slide will carry on to the neighbours.
  const [head, setHead] = useState<number | null>(null);
  const glowing = held ?? head;

  const isFull = (i: number) => (used[i] ?? 0) >= amount;

  function slotAt(x: number, y: number): number {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-slot]");
    if (!el || !groupRef.current?.contains(el)) return -1;
    return Number(el.dataset.slot);
  }

  function applyStart() {
    const d = drag.current;
    if (!d || d.applied) return;
    d.applied = true;
    onToggle?.(d.start);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const i = slotAt(e.clientX, e.clientY);
    if (i < 0 || ended?.(i)) return;
    setHead(i);
    if (d.seen.has(i)) return;
    applyStart();
    d.seen.add(i);
    if (isFull(i) !== d.fill) onToggle?.(i);
  }

  function endPress() {
    applyStart();
    drag.current = null;
    setHead(null);
  }

  return (
    <div
      ref={groupRef}
      className={cn("flex flex-wrap gap-1.5", className)}
      role="group"
      aria-label={`${name}, ${SLOTS[period]}`}
      onPointerMove={onPointerMove}
      onPointerUp={endPress}
      onPointerCancel={() => {
        drag.current = null;
        setHead(null);
      }}
    >
      {Array.from({ length: count }, (_, i) => {
        const value = used[i] ?? 0;
        const isAssumed = value > 0 && (assumed?.(i) ?? false);
        const full = value >= amount;
        const partial = value > 0 && !full;
        const label = slotLabel?.(i) ?? `Period ${i + 1}`;
        const isCurrent = i === currentIndex;
        const isEnded = ended?.(i) ?? false;
        const usable = onToggle && !isEnded;

        const slot = (
          <button
            key={caption ? undefined : i}
            type="button"
            data-slot={i}
            onPointerDown={(e) => {
              if (!usable || e.button !== 0) return;
              // Capture so the release lands here even off the row; moves
              // still bubble to the group, which finds the slot underneath.
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Not an active pointer; the slide still works within the row.
              }
              drag.current = { start: i, fill: !full, applied: false, seen: new Set([i]) };
              setHead(i);
            }}
            onClick={(e) => {
              // Pointer presses are handled above. A click with no pointer
              // behind it is the keyboard (Enter or Space).
              if (e.detail === 0 && usable) onToggle?.(i);
            }}
            disabled={!usable}
            aria-pressed={full}
            aria-label={[
              label,
              isEnded
                ? "credit has ended"
                : isAssumed
                  ? "used, marked by auto-fill"
                  : full
                    ? "used"
                    : partial
                      ? "partly used"
                      : "not used",
              isCurrent ? "current period" : null,
            ]
              .filter(Boolean)
              .join(", ")}
            title={label}
            style={{
              ...(full && !isAssumed ? { borderColor: tint } : null),
              // Auto-filled: diagonal stripes of the credit's colour and a
              // lightning mark, so it reads apart from a box ticked by hand
              // (solid with a tick) at a glance, in both themes.
              ...(full && isAssumed
                ? {
                    borderColor: tint,
                    color: tint,
                    backgroundImage: `repeating-linear-gradient(135deg, color-mix(in oklab, ${tint} 30%, transparent) 0 3px, transparent 3px 7px)`,
                  }
                : null),
              // A soft halo in the credit's own colour. The slot's own
              // shadow, so overflow-hidden (for the partial fill) cannot
              // clip it; it replaces the current-period ring while held.
              ...(glowing === i
                ? {
                    boxShadow: `0 0 0 2px var(--cd-surface), 0 0 0 4px color-mix(in oklab, ${tint} 45%, transparent), 0 0 14px 4px color-mix(in oklab, ${tint} 35%, transparent)`,
                  }
                : null),
            }}
            className={cn(
              // No overflow-hidden here: it would clip the hit layer below.
              // The partial fill clips itself instead. The hit layer adds
              // 3px a side, half the 6px gap, so a 32px slot takes a 38px
              // tap without reaching its neighbour (WCAG 2.5.8).
              "relative grid touch-pan-y place-items-center rounded-inner border select-none",
              "after:absolute after:-inset-[3px] after:content-['']",
              fluid ? "aspect-square w-full min-w-0" : caption && count < 12 ? "h-8 w-full" : "size-8",
              "transition-[background-color,border-color,transform,color]",
              "duration-[var(--cd-dur-press)] ease-out",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              usable && "active:scale-[0.94] hover:border-ink",
              !usable && "cursor-default",
              isEnded && "border-dashed",
              isEnded && "opacity-50",
              isCurrent && "ring-1 ring-muted ring-offset-2 ring-offset-surface",
              full ? (isAssumed ? "bg-bg" : "bg-bg text-surface") : "border-slot bg-bg",
            )}
          >
            {/* The fill rises from the bottom (owner, 28 November 2026):
                by the share used, so $6 of $10 reads as a box a little over
                half full, and all the way when ticked. One layer for both,
                so a tick and an untick glide rather than switch. The
                wrapper clips it to the slot's inner corner. */}
            <span
              aria-hidden
              className="absolute inset-0 overflow-hidden rounded-[calc(var(--cd-radius-inner)-1px)]"
            >
              <span
                className="absolute inset-0 transition-[transform,opacity] duration-[var(--cd-dur-panel)] ease-[var(--cd-ease-out)]"
                style={{
                  backgroundColor: tint,
                  opacity: isAssumed ? 0 : full ? 1 : 0.55,
                  transform: `scaleY(${full ? 1 : partial ? Math.min(1, value / amount) : 0})`,
                  transformOrigin: "bottom",
                }}
              />
            </span>
            {full &&
              (isAssumed ? (
                <LightningIcon size={15} weight="fill" className="relative" />
              ) : (
                <CheckIcon size={15} weight="bold" className="relative animate-in fade-in zoom-in-95 duration-200" />
              ))}
          </button>
        );

        if (!caption) return slot;
        return (
          <div key={i} className="flex min-w-0 flex-col items-center gap-1">
            {slot}
            <span
              aria-hidden
              className={cn(
                "max-w-full truncate text-[11px] leading-none",
                isCurrent ? "font-medium text-ink" : "text-muted",
              )}
            >
              {caption(i)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
