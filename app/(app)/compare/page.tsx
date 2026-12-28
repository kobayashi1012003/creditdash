import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/shell/page-header";
import { CompareView } from "@/components/compare/compare-view";
import { CARDS } from "@/data/cards.seed";

export const metadata: Metadata = pageMetadata({
  path: "/compare",
  title: "Compare credit cards side by side | CreditDash",
  description:
    "Put up to three credit cards side by side: earn rates by category, annual fees, credits a year and lounges, with the winner of each row tinted.",
});

export default function ComparePage() {
  return (
    <>
      <PageHeader
        title="Compare"
        description={
          <>
            Up to three cards, side by side. The best value in each row is in bold, at{" "}
            <Link href="/points" className="rounded-control text-ink underline underline-offset-4">
              what your points are worth to you
            </Link>
            , so a lower rate can win.
          </>
        }
      />
      <CompareView all={CARDS} />
    </>
  );
}
