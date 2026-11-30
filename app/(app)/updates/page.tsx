import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { UPDATES, UPDATE_KIND_LABELS, type UpdateKind } from "@/data/changelog";
import { MarkUpdatesSeen } from "@/components/updates/mark-seen";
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

export default function UpdatesPage() {
  return (
    <>
      <PageHeader
        title="What's new"
        description="Every change to CreditDash in plain words, newest first."
      />
      <MarkUpdatesSeen />

      <ol className="max-w-[760px] space-y-12">
        {UPDATES.map((update) => (
          <li
            key={update.date}
            className="grid gap-3 md:grid-cols-[160px_minmax(0,1fr)] md:gap-8"
          >
            <p className="text-[13px] text-muted md:pt-1.5">
              <time dateTime={update.date}>{longDate(update.date)}</time>
            </p>
            <div>
              <h2 className="font-display text-[22px] leading-tight text-balance">{update.title}</h2>
              <ul className="mt-5 space-y-3.5">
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
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
