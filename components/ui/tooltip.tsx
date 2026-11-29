"use client";

import type { ReactElement, ReactNode } from "react";
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip";
import { cn } from "@/lib/cn";

/**
 * A short explanation on hover or keyboard focus, for an icon that stands
 * in for words (owner, 28 November 2026: fewer words on the Tracker). The
 * trigger must carry the same words as its accessible name, because a
 * tooltip is never the only way to learn something: touch screens do not
 * hover.
 *
 * Scales in from its trigger, never from nothing; ink on the page colour.
 */
export function Tip({
  label,
  children,
  className,
}: {
  label: ReactNode;
  /** The trigger: an element that can take focus, such as a button. */
  children: ReactElement;
  className?: string;
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger delay={150} render={children} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner sideOffset={6} className="z-50">
          <TooltipPrimitive.Popup
            className={cn(
              "max-w-[260px] rounded-control bg-ink px-2.5 py-1.5 text-[12px] leading-snug text-bg shadow-lifted",
              "origin-[var(--transform-origin)] transition-[opacity,transform] duration-[var(--cd-dur-pop)] ease-out",
              "data-starting-style:scale-[0.95] data-starting-style:opacity-0",
              "data-ending-style:scale-[0.95] data-ending-style:opacity-0",
              className,
            )}
          >
            {label}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
