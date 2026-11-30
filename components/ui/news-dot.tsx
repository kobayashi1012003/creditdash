import { cn } from "@/lib/cn";

/**
 * A small dot meaning "something here is new to you" (owner, 30 November
 * 2026). Quiet on purpose: no count, no motion. The words are for screen
 * readers, since the dot alone says nothing to them.
 */
export function NewsDot({ label = "New", className }: { label?: string; className?: string }) {
  return (
    <span className={cn("relative inline-block size-2 shrink-0 rounded-pill bg-destructive", className)}>
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
