import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * A whole-dollar figure whose digits roll to their new value. Each digit
 * travels once, straight to where it is going, instead of every digit
 * flickering through the values between; places that appear or go slide and
 * fade with the rest. All of it is CSS transitions on transform and opacity,
 * so it never re-renders per frame and a change mid-roll simply turns round.
 *
 * `places` is the most digits the figure can have. Styles are `.roll*` in
 * globals.css; the font must have tabular figures.
 */
export function RollingNumber({ value, places, className }: { value: number; places: number; className?: string }) {
  const whole = Math.max(0, Math.round(value));
  const length = String(whole).length;
  const commasLeftOf = (place: number) =>
    Math.floor((length - 1) / 3) - Math.floor(place / 3);

  return (
    <>
      <span className="sr-only">{`$${whole.toLocaleString("en-US")}`}</span>
      <span aria-hidden className={cn("roll", className)}>
        $
        {Array.from({ length: places }, (_, i) => places - 1 - i).map((place) => {
          const on = place < length;
          const digit = Math.floor(whole / 10 ** place) % 10;
          const before = Math.max(0, length - 1 - place);
          // Later places settle a moment later, so the figure lands left to right.
          const style = {
            "--before": before,
            "--commas": Math.max(0, commasLeftOf(place)),
            "--digit": digit,
            "--order": before,
          } as CSSProperties;
          return (
            <span key={place} className="roll-place" data-on={on} style={style}>
              <span className="roll-window">
                <span className="roll-strip">
                  {DIGITS.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </span>
              </span>
              {place > 0 && place % 3 === 0 && <span className="roll-comma">,</span>}
            </span>
          );
        })}
      </span>
    </>
  );
}
