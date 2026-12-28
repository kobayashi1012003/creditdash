import Link from "next/link";
import type { Metadata } from "next";
import { CardStack } from "@/components/landing/card-stack";
import { CreditDemo } from "@/components/landing/credit-demo";
import { Laptop } from "@/components/landing/laptop";
import { MessyNotes } from "@/components/landing/messy-notes";
import { WalletDemo } from "@/components/landing/wallet-demo";
import { NoBankLogin } from "@/components/landing/no-bank-login";
import { AccountButton, DashboardButton } from "@/components/landing/session-buttons";
import { PlanPanels } from "@/components/landing/plan-panels";
import { getCardsById } from "@/lib/catalog";
import { PAYMENTS_LIVE, PRELAUNCH_NOTE } from "@/lib/plan";
import { cn } from "@/lib/cn";
import { jsonLd, organization, pageMetadata, softwareApplication } from "@/lib/seo";

const DESCRIPTION =
  "Track every credit card benefit and perk, see which card to use, and check whether each annual fee pays for itself. Free, with no bank login.";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: "CreditDash: credit card benefits tracker and organizer",
  description: DESCRIPTION,
  social: {
    title: "CreditDash: which card to use, and every credit tracked",
    description:
      "A credit card benefits tracker and organizer. See which card earns the most, tick off every credit, and check each annual fee. No bank login.",
  },
});

const SECTION = "mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-10";
/** Section headings: the claim in ink, the consequence in muted. */
const H2 = "font-display text-[32px] leading-[1.04] tracking-[-0.035em] sm:text-[44px] lg:text-[52px]";

/**
 * Structured data for search (lib/seo.ts): the app and its prices, and who
 * makes it. The questions and their FAQPage data live on /faq.
 */
const JSON_LD = [softwareApplication(DESCRIPTION), organization()].map(jsonLd);


/**
 * The home page (owner, 28 November 2026): black hero with the laptop,
 * white sections, off-white behind the live demos. Few words; each section
 * is a two-tone heading and the thing itself.
 */
export default function LandingPage() {
  const demoCards = getCardsById(["amex-gold", "csr", "venture-x", "blue-business-plus"]);
  const gallery = getCardsById([
    "amex-platinum",
    "amex-gold",
    "blue-business-plus",
    "hilton-aspire",
    "delta-reserve",
    "marriott-brilliant",
  ]);
  const walletExtras = getCardsById(["csr", "venture-x"]);

  return (
    <>
      {JSON_LD.map((json, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
      ))}

      {/* Hero: always black, the laptop opening on it. */}
      <section className="dark overflow-hidden bg-bg text-ink">
        <div className={cn(SECTION, "pt-14 pb-16 text-center sm:pt-20 lg:pt-24 lg:pb-24")}>
          <h1 className="font-display text-[44px] leading-[0.98] tracking-[-0.045em] sm:text-[64px] lg:text-[76px]">
            {/* What the product is, in the words people search for. */}
            <span className="mb-5 block font-sans text-[14px] leading-snug font-normal tracking-normal text-muted">
              Credit card benefits tracker and organizer
            </span>
            Your credit card dashboard.
            <span className="block text-muted">Every credit, accounted for.</span>
          </h1>
          <div className="mt-9 flex flex-wrap justify-center gap-2.5">
            <DashboardButton arrow />
            <AccountButton variant="outline" />
          </div>
          {!PAYMENTS_LIVE && <p className="mt-3 text-[13px] text-muted">{PRELAUNCH_NOTE}</p>}

          <div className="mt-12 sm:mt-16">
            <Laptop cards={getCardsById(["amex-platinum", "amex-gold", "csr", "csp"])} />
            <p className="mt-6 text-[12px] text-muted">Sample wallet, shown in the Tracker.</p>
          </div>
        </div>
      </section>

      {/* The Wallet: add a card, open it, see what it gives. */}
      <section className={cn(SECTION, "py-20 lg:py-28")}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,10fr)_minmax(0,14fr)] lg:items-center lg:gap-16">
          <h2 className={H2}>
            Your wallet.
            <span className="block text-muted">Every benefit, one tap away.</span>
          </h2>
          <div className="rounded-widget bg-panel p-3 sm:p-8">
            <WalletDemo gallery={gallery} wallet={walletExtras} />
          </div>
        </div>
      </section>

      {/* Which card: the working picker, on the off-white. */}
      <section className="bg-panel">
        <div className={cn(SECTION, "py-20 lg:py-28")}>
          <div className="grid items-center gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,10fr)_minmax(0,14fr)]">
            <h2 className={H2}>
              Which card?
              <span className="block text-muted">Answered before you pay.</span>
            </h2>
            <CardStack cards={demoCards} controlsClassName="-mt-8 sm:-mt-6 lg:col-span-2 lg:-mt-2" />
          </div>
        </div>
      </section>

      {/* Credits: the Tracker ticking itself off. */}
      <section id="credits" className={cn(SECTION, "scroll-mt-32 py-20 lg:scroll-mt-24 lg:py-28")}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,14fr)_minmax(0,10fr)] lg:items-center lg:gap-16">
          <h2 className={cn(H2, "lg:order-last")}>
            Every credit.
            <span className="block text-muted">Ticked off before it resets.</span>
          </h2>
          <div className="rounded-widget bg-panel p-5 sm:p-8">
            <CreditDemo />
          </div>
        </div>
      </section>

      {/* What it replaces: credits kept in a notes app. */}
      <section className={cn(SECTION, "pb-20 lg:pb-28")}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,10fr)_minmax(0,14fr)] lg:items-center lg:gap-16">
          <h2 className={H2}>
            No more notes app.
            <span className="block text-muted">No more guessing what you used.</span>
          </h2>
          <div className="rounded-widget bg-panel p-3 sm:p-8">
            <div className="mx-auto max-w-[460px] rounded-widget border border-line bg-surface p-5 shadow-[var(--cd-shadow-soft)] sm:p-6">
              <MessyNotes />
            </div>
          </div>
        </div>
      </section>

      {/* Privacy, on black: the refusal, drawn. */}
      <section className="dark bg-bg text-ink">
        <div className={cn(SECTION, "grid gap-12 py-20 lg:grid-cols-[minmax(0,9fr)_minmax(0,15fr)] lg:items-center lg:gap-16 lg:py-28")}>
          <div>
            <h2 className={H2}>
              No bank login.
              <span className="block text-muted">Ever.</span>
            </h2>
            <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-muted">
              You add the cards you own. There is no field for a card number,
              a security code or a password.
            </p>
          </div>
          <NoBankLogin />
        </div>
      </section>

      {/* Pricing. */}
      <section id="pricing" className={cn(SECTION, "scroll-mt-32 py-20 lg:scroll-mt-24 lg:py-28")}>
        <h2 className={H2}>
          Free, or Premium.
          <span className="block text-muted">No ads on either.</span>
        </h2>
        <PlanPanels className="mt-12" />
        <p className="mt-5 text-[13px]">
          <Link
            href="/pricing"
            className="rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Compare the plans in full
          </Link>
        </p>
      </section>

      {/* The close, running into the black footer. */}
      <section className="dark bg-bg text-ink">
        <div className={cn(SECTION, "py-20 lg:py-28")}>
          <h2 className="max-w-[16ch] font-display text-[40px] leading-[1.02] tracking-[-0.045em] sm:text-[56px] lg:text-[68px]">
            Your credit card dashboard.
            <span className="block text-muted">Free to start.</span>
          </h2>
          <div className="mt-9 flex flex-wrap gap-2.5">
            <DashboardButton arrow />
            <AccountButton variant="outline" visitorsOnly />
          </div>
        </div>
      </section>
    </>
  );
}
