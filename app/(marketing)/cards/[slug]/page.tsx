import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaretRightIcon } from "@phosphor-icons/react/ssr";
import { CARDS } from "@/data/cards.seed";
import { CardDetails } from "@/components/wallet/card-drawer";
import { cardLabel } from "@/lib/card-label";
import { DashboardButton } from "@/components/landing/session-buttons";
import { Button } from "@/components/ui/button";
import { breadcrumbList, cardPageSlug, issuerAnchor, jsonLd, pageMetadata } from "@/lib/seo";
import { cardAnnualCreditValue } from "@/lib/credits";
import { usd } from "@/lib/format";

/**
 * One card's public page (28 November 2026): what the site search links to,
 * and the per-card pages the SEO plan wanted for long-tail searches. The
 * same details as the Wallet's card dialog, as a page. Static: every card
 * in CARDS is built at build time, and any other slug is a 404.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return CARDS.map((card) => ({ slug: cardPageSlug(card) }));
}

function cardFor(slug: string) {
  return CARDS.find((c) => cardPageSlug(c) === slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const card = cardFor(slug);
  if (!card) return {};
  const name = cardLabel(card);
  const fee = card.annualFee === 0 ? "no annual fee" : `a ${usd(card.annualFee)} annual fee`;
  const credits = cardAnnualCreditValue(card);
  return pageMetadata({
    path: `/cards/${slug}`,
    title: `${name} benefits and credits | CreditDash`,
    description: `${name}: earn rates, ${credits > 0 ? `${usd(credits)} a year in credits, ` : ""}perks and ${fee}, checked against the issuer. Track its credits free with CreditDash.`,
  });
}

export default async function CardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = cardFor(slug);
  if (!card) notFound();
  const name = cardLabel(card);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            breadcrumbList([
              { name: "Cards", path: "/cards" },
              { name, path: `/cards/${slug}` },
            ]),
          ),
        }}
      />
      <div className="mx-auto w-full max-w-[1080px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
        <nav aria-label="Breadcrumb" className="mb-6 text-[13px] text-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/cards" className="rounded-control underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                Cards
              </Link>
            </li>
            <li aria-hidden>
              <CaretRightIcon size={11} />
            </li>
            <li>
              <Link
                href={`/cards#${issuerAnchor(card.issuer)}`}
                className="rounded-control underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {card.issuer}
              </Link>
            </li>
            <li aria-hidden>
              <CaretRightIcon size={11} />
            </li>
            <li aria-current="page" className="text-ink">
              {card.name}
            </li>
          </ol>
        </nav>

        <article className="overflow-hidden rounded-widget border border-line bg-surface">
          <CardDetails card={card} variant="page" />
        </article>

        <section className="mt-8 flex flex-col gap-4 rounded-widget border border-line bg-panel px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <h2 className="text-[17px] font-medium tracking-[-0.01em]">Hold this card?</h2>
            <p className="mt-1 max-w-[52ch] text-[14px] leading-relaxed text-muted">
              Add it to your wallet to tick off its credits as you use them and see what is left before each one resets.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <DashboardButton size="sm" />
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/compare" />}>
              Compare cards
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
