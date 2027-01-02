import type { Metadata } from "next";
import { jsonLd, pageMetadata, softwareApplication } from "@/lib/seo";
import Link from "next/link";
import { CheckIcon, MinusIcon } from "@phosphor-icons/react/ssr";
import { PlanCta } from "@/components/landing/plan-cta";
import { AutoFillDemo } from "@/components/pricing/autofill-demo";
import { NotesDemo } from "@/components/pricing/notes-demo";
import { PlanHero } from "@/components/pricing/plan-hero";
import { WalletSizeDemo, type WalletRow } from "@/components/pricing/wallet-size-demo";
import { cardLabel } from "@/lib/card-label";
import { getCardsById } from "@/lib/catalog";
import { annualValue, liveCredits } from "@/lib/credits";
import { PAYMENTS_LIVE, PRELAUNCH_NOTE, PREMIUM_PRICE_MONTHLY, PREMIUM_PRICE_YEARLY } from "@/lib/plan";
import { cn } from "@/lib/cn";
import { HELP } from "@/data/help";
import { HelpAnswer } from "@/components/faq/help-answer";

const TEXT_LINK =
  "rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const DESCRIPTION =
  `Free for one card, with full benefit tracking and every calculator. Premium is $${PREMIUM_PRICE_MONTHLY} a month or $${PREMIUM_PRICE_YEARLY} a year for unlimited cards, auto-fill and notes.`;

export const metadata: Metadata = pageMetadata({
  path: "/pricing",
  title: "Pricing: a free credit card benefits tracker | CreditDash",
  description: DESCRIPTION,
});

const SECTION = "mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-10";

const H2 = "font-display text-[32px] leading-[1.04] tracking-[-0.035em] sm:text-[44px] lg:text-[52px]";
const H3 = "font-display text-[24px] leading-[1.1] text-balance sm:text-[28px]";

/** The card Free holds: many people carry it as their only benefits card
 *  (owner). Premium's rack shows the Sapphire Reserve instead. */
const FREE_CARD = "csp";
const PREMIUM_RACK = ["amex-gold", "csr", "delta-reserve", "amex-platinum", "venture-x", "hilton-aspire", "bilt-palladium"];
/** The widget's wallet: the Free card, then what Premium adds to it. */
const WALLET = [FREE_CARD, "csr", "amex-gold", "amex-platinum", "delta-reserve", "venture-x"];

/** true: included. false: not. A string: included, with that detail. */
type Row = { label: string; free: boolean | string; premium: boolean | string };

/** What only Premium has comes first, so the difference is read before the overlap. */
const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "More with Premium",
    rows: [
      { label: "Saved cards", free: "1", premium: "Unlimited" },
      { label: "Auto-fill credits as each period starts", free: false, premium: true },
      { label: "Notes on any credit", free: false, premium: true },
    ],
  },
  {
    title: "On both plans",
    rows: [
      { label: "Which card to use, by category or store", free: true, premium: true },
      { label: "Credit Tracker", free: true, premium: true },
      { label: "Annual fee check", free: true, premium: true },
      { label: "Calculators", free: true, premium: true },
      { label: "Compare any cards", free: true, premium: true },
      { label: "Sync across devices", free: "With an account", premium: "With an account" },
      { label: "Ads", free: "None", premium: "None" },
    ],
  },
];

/**
 * The billing questions people ask before paying, straight from the help
 * centre (data/help.ts), so pricing and the FAQ never disagree (owner, 30
 * November 2026). The rest are a link away.
 */
const QUESTION_IDS = ["autofill-what", "cancel", "downgrade-cards", "switch-interval", "failed-payment"];
const QUESTIONS = QUESTION_IDS.map((id) => HELP.find((a) => a.id === id)).filter(
  (a): a is (typeof HELP)[number] => Boolean(a),
);

function Cell({ value }: { value: boolean | string }) {
  if (value === true) {
    return (
      <>
        <CheckIcon size={16} weight="bold" aria-hidden />
        <span className="sr-only">Included</span>
      </>
    );
  }
  if (value === false) {
    return (
      <>
        <MinusIcon size={16} aria-hidden className="text-muted" />
        <span className="sr-only">Not included</span>
      </>
    );
  }
  return <>{value}</>;
}

/** schema.org description for search results (lib/seo.ts), shared with the home page. */
const JSON_LD = jsonLd(softwareApplication(DESCRIPTION));

export default function PricingPage() {
  const [freeCard] = getCardsById([FREE_CARD]);
  const rows: WalletRow[] = getCardsById(WALLET).map((card) => {
    const credits = liveCredits(card.credits);
    return {
      card,
      label: cardLabel(card),
      credits: credits.length,
      yearly: Math.round(credits.reduce((sum, c) => sum + annualValue(c), 0)),
    };
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />

      {/* The plans, on black like the home page's hero, so the cards are
          the colour. */}
      <section className="dark bg-bg text-ink">
        <div className={cn(SECTION, "pt-10 pb-16 lg:pt-14 lg:pb-20")}>
          <h1 className="font-display text-[40px] leading-[1.0] tracking-[-0.04em] sm:text-[56px] lg:text-[68px]">
            One card is free. <span className="block text-muted">Premium holds them all.</span>
          </h1>
          <div className="mt-9 lg:mt-11">
            <PlanHero free={freeCard} cards={getCardsById(PREMIUM_RACK)} />
          </div>
          <p className="mt-5 text-[13px] text-muted">
            {!PAYMENTS_LIVE && `${PRELAUNCH_NOTE} `}No ads on either plan. Not sure yet?{" "}
            <Link href="/wallet" className={TEXT_LINK}>
              Try the demo
            </Link>
            , which is the whole app.
          </p>
        </div>
      </section>

      {/* What Premium adds, each shown working. */}
      <section className={cn(SECTION, "py-20 lg:py-28")}>
        <h2 className={H2}>
          Every card counted.
          <span className="block text-muted">Not just the first one.</span>
        </h2>
        <div className="mt-10 lg:mt-12">
          <WalletSizeDemo rows={rows} />
        </div>

        <div className="mt-14 grid grid-cols-1 gap-x-6 gap-y-14 lg:mt-20 lg:grid-cols-[minmax(0,14fr)_minmax(0,10fr)]">
          <div className="flex flex-col">
            <h3 className={H3}>
              Auto-fill. <span className="text-muted">The credits you always use, marked for you.</span>
            </h3>
            <div className="mt-6 flex-1 rounded-widget bg-panel p-4 sm:p-7">
              <AutoFillDemo />
            </div>
          </div>
          <div className="flex flex-col">
            <h3 className={H3}>
              Notes. <span className="text-muted">The fine print, kept beside the credit.</span>
            </h3>
            <div className="mt-6 flex-1 rounded-widget bg-panel p-4 sm:p-7">
              <NotesDemo />
            </div>
          </div>
        </div>
        <p className="mt-6 text-[13px] text-muted">Sample wallet and notes, with each card&apos;s real credits.</p>
      </section>

      <section className={cn(SECTION, "pb-20 lg:pb-28")}>
        <h2 className={H2}>Side by side</h2>
        {/* relative: the sr-only labels in the cells need a positioned
            ancestor, or they widen the page. */}
        <div className="relative mt-8 lg:mt-10">
          <table className="w-full table-fixed border-separate border-spacing-0 text-[15px]">
            <thead>
              <tr className="text-left align-bottom">
                <th scope="col" className="w-[44%] pb-4 font-normal sm:w-1/2">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col" className="pr-3 pb-4 font-display text-[18px] sm:text-[22px]">Free</th>
                <th
                  scope="col"
                  className="rounded-t-widget bg-panel px-3 pt-5 pb-4 font-display text-[18px] sm:px-6 sm:text-[22px]"
                >
                  Premium
                </th>
              </tr>
            </thead>
            {GROUPS.map((group, g) => (
              <tbody key={group.title}>
                <tr className="text-left">
                  <th scope="rowgroup" className={cn("pb-3 text-[13px] font-medium", g > 0 && "pt-9")}>
                    {group.title}
                  </th>
                  <td />
                  <td className="bg-panel" />
                </tr>
                {group.rows.map((r, i) => {
                  const last = g === GROUPS.length - 1 && i === group.rows.length - 1;
                  return (
                    <tr key={r.label} className="align-middle">
                      <th
                        scope="row"
                        className={cn(
                          "border-t border-line py-4 pr-4 text-left font-normal",
                          g > 0 ? "text-muted" : "sm:text-[17px]",
                        )}
                      >
                        {r.label}
                      </th>
                      <td className="relative border-t border-line py-4 pr-3 text-muted">
                        <Cell value={r.free} />
                      </td>
                      <td
                        className={cn(
                          "relative border-t border-line bg-panel px-3 py-4 sm:px-6",
                          g === 0 && "font-medium",
                          last && "rounded-b-widget",
                        )}
                      >
                        <Cell value={r.premium} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      <section className={cn(SECTION, "grid grid-cols-1 gap-x-16 gap-y-8 pb-20 lg:grid-cols-[minmax(0,8fr)_minmax(0,15fr)] lg:pb-28")}>
        <div>
          <h2 className={H3}>Billing questions</h2>
          <p className="mt-4 max-w-[36ch] text-[14px] leading-relaxed text-muted">
            More answers in{" "}
            <Link href="/faq#topic-billing" className={TEXT_LINK}>
              Help and FAQ
            </Link>
            . The full billing terms are in the{" "}
            <Link href="/terms" className={TEXT_LINK}>
              Terms
            </Link>
            .
          </p>
        </div>
        <div className="border-t border-line">
          {QUESTIONS.map((article) => (
            <HelpAnswer key={article.id} article={article} />
          ))}
        </div>
      </section>

      {/* The close, running into the black footer. */}
      <section className="dark bg-bg text-ink">
        <div
          className={cn(
            SECTION,
            "grid grid-cols-1 gap-x-16 gap-y-9 py-20 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-end lg:py-28",
          )}
        >
          <h2 className="font-display text-[40px] leading-[1.02] tracking-[-0.04em] sm:text-[56px] lg:text-[68px]">
            Your whole wallet.
            <span className="block text-muted">${PREMIUM_PRICE_YEARLY} a year.</span>
          </h2>
          <div className="max-w-[300px] space-y-2.5">
            <PlanCta plan="year" primary />
            <PlanCta plan="free" />
          </div>
        </div>
      </section>
    </>
  );
}
