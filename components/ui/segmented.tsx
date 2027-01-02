"use client";

import type { CSSProperties } from "react";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { cn } from "@/lib/cn";

/**
 * A few choices side by side, with the ink fill sliding between them. One
 * tab stop with arrow keys, like every radio group here. `stack` lists the
 * choices under each other on phones, where long labels need the width, and
 * the fill then slides up and down. Styles are `.seg*` in globals.css.
 */
export function Segmented({
  label,
  options,
  selected,
  onSelect,
  stack = false,
  className,
}: {
  label: string;
  options: readonly string[];
  selected: number;
  onSelect: (index: number) => void;
  stack?: boolean;
  className?: string;
}) {
  const roving = useRovingFocus(options.length, selected, onSelect);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={roving.onKeyDown}
      data-stack={stack}
      style={{ "--n": options.length, "--i": selected } as CSSProperties}
      className={cn("seg rounded-inner border border-line p-1", className)}
    >
      <span aria-hidden className="seg-thumb rounded-control bg-ink" />
      {options.map((option, i) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={selected === i}
          onClick={() => onSelect(i)}
          {...roving.itemProps(i)}
          className={cn(
            "relative min-h-8 rounded-control px-2 text-[13px] leading-tight font-medium sm:px-4 pointer-coarse:min-h-11",
            "transition-colors duration-[var(--cd-dur-glide)] ease-out",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            selected === i ? "text-bg" : "text-muted hover:text-ink",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
