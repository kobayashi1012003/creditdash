import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { CaretDownIcon } from "@phosphor-icons/react/ssr";
import { UPDATES, UPDATE_KIND_LABELS, type Update, type UpdateKind } from "@/data/changelog";
import { MarkUpdatesSeen } from "@/components/updates/mark-seen";
import { RememberedDetails } from "@/components/ui/remembered-details";
import { longDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/cn";

export const metadata: Metadata = pageMetadata({
  path: "/updates",
  title: "What's new in CreditDash, the credit card tracker",
  description:
    "Every change to CreditDash in plain words, newest first: new features, new cards, improvements and fixes.",
});

/** Each kind keeps one quiet tag colour, the way categories keep a pastel. */
const KIND_STYLE: Record<UpdateKind, string> = {
  new: "bg-mint text-mint-ink",
  improved: "bg-sky text-sky-ink",
  fixed: "bg-butter text-butter-ink",
  removed: "bg-peach text-peach-ink",
};

/** How many of the newest updates show in full; older ones fold to a line. */
const OPEN_COUNT = 3;

export default function UpdatesPage() {
  // Grouped by year, newest first (owner, 30 November 2026). This year's
  // group is open; earlier years fold to one line each.
  const years = [...new Set(UPDATES.map((u) => u.date.slice(0, 4)))];
  const latestYear = years[0];

  return (
    <>
      <PageHeader
        title="What's new"
        description="Every change to CreditDash in plain words, newest first."
      />
      <MarkUpdatesSeen />

      <div className="max-w-[760px] space-y-12">
        {years.map((year) => {
          const updates = UPDATES.filter((u) => u.date.startsWith(year));
          const list = (
            <ol className="mt-6 space-y-3">
              {updates.map((update) => (
                <UpdateEntry
                  key={update.date}
                  update={update}
                  open={UPDATES.indexOf(update) < OPEN_COUNT}
                />
              ))}
            </ol>
          );
          return year === latestYear ? (
            <section key={year} aria-labelledby={`y${year}`}>
              <h2 id={`y${year}`} className="font-display text-[28px] leading-none">
                {year}
              </h2>
              {list}
            </section>
          ) : (
            <RememberedDetails
              key={year}
              id={`updates-year-${year}`}
              className="group/year"
              summary={
                <summary className={cn(SUMMARY, "items-baseline gap-3")}>
                  <span className="font-display text-[28px] leading-none">{year}</span>
                  <span className="text-[13px] text-muted">
                    {updates.length} {updates.length === 1 ? "update" : "updates"}
                  </span>
                  <CaretDownIcon
                    size={16}
                    aria-hidden
                    className="ml-auto self-center text-muted transition-transform duration-[var(--cd-dur-menu)] ease-out group-open/year:rotate-180"
                  />
                </summary>
              }
            >
              {list}
            </RememberedDetails>
          );
        })}
      </div>
    </>
  );
}

const SUMMARY =
  "flex cursor-pointer list-none rounded-inner [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus";

/**
 * One update, as a fold: its date and title always, its lines when open.
 * The newest few start open, so the page reads like notes; the rest stay a
 * line each however many pile up.
 */
function UpdateEntry({ update, open }: { update: Update; open: boolean }) {
  return (
    <li className="rounded-widget border border-line bg-surface">
      {/* Remembered in this browser, so an update folded away stays
          folded on the next visit. */}
      <RememberedDetails
        id={`update-${update.date}`}
        defaultOpen={open}
        className="group"
        summary={
        <summary className={cn(SUMMARY, "items-start gap-4 p-5 sm:p-6")}>
          <span className="grid min-w-0 flex-1 gap-1 md:grid-cols-[150px_minmax(0,1fr)] md:gap-6">
            <time dateTime={update.date} className="text-[13px] text-muted md:pt-1">
              {longDate(update.date)}
            </time>
            <span className="font-display text-[20px] leading-tight text-balance">{update.title}</span>
          </span>
          <CaretDownIcon
            size={16}
            aria-hidden
            className="mt-1 shrink-0 text-muted transition-transform duration-[var(--cd-dur-menu)] ease-out group-open:rotate-180"
          />
        </summary>
        }
      >
        <ul className="space-y-3.5 px-5 pb-6 sm:px-6 md:pl-[calc(150px+3rem)]">
          {update.items.map((item) => (
            <li key={item.text} className="grid gap-1.5 sm:grid-cols-[88px_minmax(0,1fr)] sm:items-baseline sm:gap-3">
              <span
                className={cn(
                  "w-fit rounded-control px-1.5 py-px text-[12px] font-medium",
                  KIND_STYLE[item.kind],
                )}
              >
                {UPDATE_KIND_LABELS[item.kind]}
              </span>
              <p className="text-[15px] leading-relaxed">{item.text}</p>
            </li>
          ))}
        </ul>
      </RememberedDetails>
    </li>
  );
}
