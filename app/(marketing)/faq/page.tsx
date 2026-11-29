import type { Metadata } from "next";
import { FAQ } from "@/components/landing/faq";
import { faqPage, jsonLd, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/faq",
  title: "Credit card benefits tracker FAQ | CreditDash",
  description:
    "How CreditDash tracks credit card credits and perks, which card to use, what it costs, and why it never asks for a bank login.",
});

/**
 * The questions people ask first (moved off the home page, owner, 28
 * November 2026). Shown in full, never folded away, and repeated as FAQPage
 * JSON-LD, which must match the visible text word for word: both read FAQ.
 */
export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faqPage(FAQ)) }} />
      <div className="mx-auto w-full max-w-[1200px] px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
          <h1 className="font-display text-[40px] leading-[1.02] tracking-[-0.045em] sm:text-[52px] lg:sticky lg:top-28 lg:self-start">
            Questions.
            <span className="block text-muted">Answered plainly.</span>
          </h1>
          <dl className="border-t border-line">
            {FAQ.map(({ question, answer }) => (
              <div key={question} className="border-b border-line py-7">
                <dt className="text-[18px] font-medium tracking-[-0.015em]">{question}</dt>
                <dd className="mt-2.5 max-w-[62ch] text-[15px] leading-relaxed text-muted">{answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </>
  );
}
