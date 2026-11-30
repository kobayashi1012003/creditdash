import { usd } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ProgressRing } from "@/components/ui/progress-ring";

/**
 * The Tracker's summary tiles, as the marketing demos show them (30
 * November 2026): Credits used with its ring, and Credits left, drawn the
 * way the app draws them so the demos look like the product. Whole dollars,
 * like the app's big figures.
 */
export function DemoTiles({
  used,
  available,
  className,
}: {
  used: number;
  available: number;
  className?: string;
}) {
  const tiles = [
    {
      label: "Credits used",
      big: usd(used),
      sub: `of ${usd(available)}`,
      ring: available > 0 ? used / available : 0,
    },
    { label: "Credits left", big: usd(Math.max(0, available - used)), sub: "this year" },
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-3", className)} aria-live="off">
      {tiles.map((t) => (
        <div key={t.label} className="min-w-0 rounded-widget border border-line bg-surface p-4 shadow-soft">
          <dt className="flex min-h-[30px] items-start justify-between gap-2 text-[13px] text-muted">
            <span className="pt-0.5">{t.label}</span>
            {t.ring !== undefined && <ProgressRing value={t.ring} size={30} thickness={4} />}
          </dt>
          <dd className="mt-3 font-display text-[28px] leading-none tracking-[-0.035em] whitespace-nowrap tabular-nums">
            {t.big}
          </dd>
          <dd className="mt-2 text-[13px] text-muted">{t.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A credit's heading line as the Tracker's rows draw it. */
export function DemoCreditHead({
  name,
  category,
  per,
  used,
  available,
}: {
  name: string;
  category: string;
  per: string;
  used: number;
  available: number;
}) {
  return (
    <div className="mb-2.5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-[15px] font-medium">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-pill"
            style={{ backgroundColor: `var(--cd-cat-${category}-ink)` }}
          />
          <span className="truncate">{name}</span>
        </p>
        <p className="mt-0.5 text-[13px] text-muted">{per}</p>
      </div>
      <p className="shrink-0 text-[13px] text-muted tabular-nums">
        <span className="text-ink">{usd(used)}</span> of {usd(available)}
      </p>
    </div>
  );
}
