import type { CardCredit } from "@/data/types";
import { cn } from "@/lib/cn";

/**
 * Where a credit counts, as a list (owner, 29 November 2026). An entry with
 * its own condition is marked with an asterisk and the condition goes in a
 * footnote under the list, so "Peacock only when bought direct" reads as a
 * rule about Peacock, not as the credit's only option. Server-safe.
 */
export function CreditWhere({
  credit,
  className,
  compact = false,
}: {
  credit: CardCredit;
  className?: string;
  compact?: boolean;
}) {
  const entries = credit.appliesTo;
  if (!entries || entries.length === 0) return null;

  // One more asterisk per footnoted entry, in list order.
  let n = 0;
  const marked = entries.map((e) => ({ ...e, mark: e.note ? "*".repeat(++n) : "" }));
  const notes = marked.filter((e) => e.note);

  return (
    <div className={cn(compact ? "text-[12px]" : "text-[13px]", className)}>
      <p className="sr-only">Counts at:</p>
      <ul className="flex flex-wrap gap-1.5" aria-label={`Where the ${credit.name} counts`}>
        {marked.map((e) => (
          <li
            key={e.name}
            className={cn(
              "rounded-control border border-line text-ink",
              compact ? "px-1.5 py-px" : "px-2 py-0.5",
            )}
          >
            {e.name}
            {e.mark && (
              <span aria-hidden className="text-muted">
                {e.mark}
              </span>
            )}
            {e.note && <span className="sr-only"> ({e.note})</span>}
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <ul aria-hidden className="mt-1.5 space-y-0.5 leading-snug text-muted">
          {notes.map((e) => (
            <li key={e.name}>
              {e.mark} {e.name}: {e.note}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
