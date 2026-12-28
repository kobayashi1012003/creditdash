import type { Metadata } from "next";
import { jsonLd, pageMetadata, softwareApplication } from "@/lib/seo";
import Link from "next/link";
import { CheckIcon, MinusIcon } from "@phosphor-icons/react/ssr";
import { PlanPanels } from "@/components/landing/plan-panels";
import { DashboardButton } from "@/components/landing/session-buttons";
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

/** true: included. false: not. A string: included, with that detail. */
const ROWS: { label: string; free: boolean | string; premium: boolean | string }[] = [
  { label: "Saved cards", free: "1", premium: "Unlimited" },
  { label: "Which card to use, by category or store", free: true, premium: true },
  { label: "Credit Tracker", free: true, premium: true },
  { label: "Auto-fill credits as each period starts", free: false, premium: true },
  { label: "Notes on any credit", free: false, premium: true },
  { label: "Annual fee check", free: true, premium: true },
  { label: "Calculators", free: true, premium: true },
  { label: "Compare any cards", free: true, premium: true },
  { label: "Sync across devices", free: "With an account", premium: "With an account" },
  { label: "Ads", free: "None", premium: "None" },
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
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <section className={cn(SECTION, "pt-14 pb-10 lg:pt-20")}>
        <h1 className="max-w-[16ch] font-display text-[40px] leading-[1.02] tracking-[-0.04em] sm:text-[56px]">
          Free, or Premium. <span className="text-muted">No ads on either.</span>
        </h1>
        <PlanPanels className="mt-10" />
        <p className="mt-5 text-[13px] text-muted">
          {!PAYMENTS_LIVE && `${PRELAUNCH_NOTE} `}The demo is the whole app. Pick any cards to try it.
        </p>
      </section>

      <section className={cn(SECTION, "pb-16 lg:pb-24")}>
        <h2 className="font-display text-[26px] leading-tight sm:text-[30px]">Side by side</h2>
        {/* relative: the sr-only labels in the cells need a positioned
            ancestor inside the scroller, or they widen the page. */}
        <div className="relative mt-6 lg:max-w-[880px]">
          <table className="w-full table-fixed border-collapse text-[15px]">
            <thead>
              <tr className="text-left text-[13px] text-muted">
                <th scope="col" className="w-[46%] pb-3 font-normal">
                  <span className="sr-only">Feature</span>
                </th>
                <th scope="col" className="pb-3 font-medium text-ink">Free</th>
                <th scope="col" className="pb-3 font-medium text-ink">Premium</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.label} className="border-t border-line align-top">
                  <th scope="row" className="py-3.5 pr-4 text-left font-normal text-muted">
                    {r.label}
                  </th>
                  <td className="relative py-3.5 pr-3">
                    <Cell value={r.free} />
                  </td>
                  <td className="relative py-3.5">
                    <Cell value={r.premium} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={cn(SECTION, "pb-20 lg:pb-28")}>
        <h2 className="font-display text-[26px] leading-tight sm:text-[30px]">Billing questions</h2>
        <div className="mt-6 border-t border-line lg:max-w-[880px]">
          {QUESTIONS.map((article) => (
            <HelpAnswer key={article.id} article={article} />
          ))}
        </div>
        <p className="mt-6 text-[14px] text-muted">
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
        <div className="mt-10">
          <DashboardButton arrow />
        </div>
      </section>
    </>
  );
}
