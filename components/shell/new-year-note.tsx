"use client";

import { cn } from "@/lib/cn";
import { isNewYearWeek } from "@/lib/new-year";
import { useStoredFlag } from "@/lib/use-stored-flag";
import { useToday } from "@/lib/use-today";

/**
 * A quiet "Happy New Year", its year rolling from 2026 to 2027, in space
 * that was already empty: under the sidebar's logo, and above the page
 * title on phones (owner, 1 January 2027). Out of the layout and not
 * clickable, so nothing moves for it. Plays once per visit, then rests; the
 * resting state is the base style, so reduced motion simply shows that (the
 * `.ny-*` rules in globals.css).
 */
export function NewYearNote({ className }: { className?: string }) {
  const today = useToday();
  const [played, setPlayed] = useStoredFlag("creditdash:new-year-played", false, { session: true });

  if (!isNewYearWeek(today)) return null;

  return (
    <p
      data-new-year
      className={cn(
        "pointer-events-none absolute text-[13px] leading-4 whitespace-nowrap text-muted select-none",
        !played && "ny-play",
        className,
      )}
    >
      <span className="sr-only">Happy New Year 2027</span>
      <span aria-hidden className="flex">
        Happy New Year&nbsp;
        <span className="flex font-medium text-ink">
          202
          <span className="block h-4 overflow-clip">
            <span className="ny-digit block" onAnimationEnd={() => setPlayed(true)}>
              <span className="block">6</span>
              <span className="block">7</span>
            </span>
          </span>
        </span>
      </span>
    </p>
  );
}
