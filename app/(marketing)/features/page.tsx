import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DashboardButton } from "@/components/landing/session-buttons";
import { CalculatorDemo } from "@/components/features/calculator-demo";
import { CompareDemo } from "@/components/features/compare-demo";
import { NotesTyped } from "@/components/features/notes-typed";
import { TrackerDemo } from "@/components/features/tracker-demo";
import { WalletDeck } from "@/components/features/wallet-deck";
import { getCardsById } from "@/lib/catalog";
import { cn } from "@/lib/cn";

const DESCRIPTION =
  "See which card earns the most, tick off every statement credit and travel perk as you use it, and check whether a card or a redemption is worth it.";

export const metadata: Metadata = pageMetadata({
  path: "/features",
  title: "Features: credit card perks tracker | CreditDash",
  description: DESCRIPTION,
});

const SECTION = "mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-10";
/** Two-tone: the feature's own name, as the dashboard calls it (owner, 6
 *  November 2026), then what it does for you. */
const H2 = "font-display text-[32px] leading-[1.04] tracking-[-0.035em] text-balance sm:text-[44px] lg:text-[52px]";
const BODY = "max-w-[46ch] text-[16px] leading-relaxed text-muted";
const TEXT_LINK =
  "rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** The sample wallet and comparison (owner, 1 January 2027). */
const DECK = ["amex-gold", "amex-platinum", "csr", "csp", "venture-x"];
const COMPARED = ["venture-x", "amex-platinum", "csr"];

/**
 * The dashboard's features by name, in the owner's order, each one working
 * (rebuilt 1 January 2027 after the pricing page). The demos move from one
 * state to the next and never restart from nothing; see "Features page" in
 * CLAUDE.md.
 */
export default function FeaturesPage() {
  const [gold] = getCardsById(["amex-gold"]);
  const [first, second, third] = getCardsById(COMPARED);

  return (
    <>
      {/* The opening is the Wallet itself, its cards already in order. */}
      <section className="dark overflow-hidden bg-bg text-ink">
        <div className={cn(SECTION, "pt-10 pb-16 lg:pt-14 lg:pb-20")}>
          <div className="grid grid-cols-1 gap-x-16 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-end">
            <h1 className="font-display text-[44px] leading-[0.98] tracking-[-0.04em] sm:text-[64px] lg:text-[76px]">
              Every card. <span className="block">Every credit.</span>
              <span className="block text-muted">Every time.</span>
            </h1>
            <div>
              <h2 className="font-display text-[22px] leading-tight">Wallet</h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
                Every card you carry, in order for what you are buying. Pick a
                category and the best one comes to the front.
              </p>
            </div>
          </div>
          <div className="mt-10 lg:mt-14">
            <WalletDeck cards={getCardsById(DECK)} />
          </div>
          <p className="mt-5 text-[13px] text-muted">
            * Booked through the issuer&apos;s travel site, or with the card&apos;s own brand. Ranked at CreditDash&apos;s default point values.
          </p>
        </div>
      </section>

      <section className={cn(SECTION, "py-20 lg:py-28")}>
        <div className="grid grid-cols-1 gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,13fr)_minmax(0,10fr)] lg:items-end">
          <h2 className={H2}>
            Tracker.
            <span className="block text-muted">A whole year in two strokes.</span>
          </h2>
          <p className={BODY}>
            Tick a credit as you use it, or hold and slide across a run of
            months. It knows when each one resets and what is about to run out.
          </p>
        </div>
        <div className="mt-10 lg:mt-12">
          <TrackerDemo card={gold} />
        </div>
        <p className="mt-5 text-[13px] text-muted">A sample year with the Amex Gold&apos;s own credits.</p>
      </section>

      <section className={cn(SECTION, "pb-20 lg:pb-28")}>
        <div className="grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,10fr)_minmax(0,13fr)] lg:items-center">
          <div>
            <h2 className={H2}>
              Notes.
              <span className="block text-muted">The detail you would forget.</span>
            </h2>
            <p className={cn(BODY, "mt-5")}>
              Keep one beside any credit, and find them all on one page.{" "}
              <Link href="/pricing" className={cn(TEXT_LINK, "whitespace-nowrap")}>
                Part of Premium
              </Link>
            </p>
          </div>
          <NotesTyped />
        </div>
      </section>

      <section className="bg-panel">
        <div className={cn(SECTION, "py-20 lg:py-28")}>
          <h2 className={H2}>
            Calculators.
            <span className="block text-muted">Three questions, straight answers.</span>
          </h2>
          <div className="mt-10 lg:mt-12">
            <CalculatorDemo />
          </div>
          <p className="mt-5 text-[13px] text-muted">Shortened from the app, with sample numbers. Change any of them. Not financial advice.</p>
        </div>
      </section>

      <section className={cn(SECTION, "py-20 lg:py-28")}>
        <div className="grid grid-cols-1 gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,13fr)_minmax(0,10fr)] lg:items-end">
          <h2 className={H2}>
            Compare.
            <span className="block text-muted">The winner, row by row.</span>
          </h2>
          <p className={BODY}>
            Up to three cards side by side: fees, earn rates and credits. Pick
            any card at the top of a column and every row is worked out again.
          </p>
        </div>
        <div className="mt-10 rounded-widget bg-panel p-3 sm:p-7 lg:mt-12">
          <CompareDemo cards={[first, second, third]} />
        </div>
        <p className="mt-5 text-[13px] text-muted">
          Best rates, travel sites included. Winners at CreditDash&apos;s default point values.
        </p>
      </section>

      <section className="bg-band text-band-ink">
        <div className={cn(SECTION, "py-20 lg:py-28")}>
          <h2 className="max-w-[16ch] font-display text-[40px] leading-[1.02] tracking-[-0.04em] sm:text-[56px] lg:text-[64px]">
            Start with one card.{" "}
            <span className="text-band-muted">It costs nothing.</span>
          </h2>
          <div className="mt-9 flex flex-wrap gap-2.5">
            <DashboardButton arrow className="bg-band-ink text-band hover:bg-band-ink/90" />
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/pricing" />}
              className="border-band-line bg-transparent text-band-ink hover:border-band-muted"
            >
              See pricing
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
