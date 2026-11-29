import type { Metadata } from "next";
import Link from "next/link";
import {
  CalculatorIcon,
  CalendarBlankIcon,
  CreditCardIcon,
  LightningIcon,
  ListChecksIcon,
  PlusIcon,
  RocketLaunchIcon,
  ShieldCheckIcon,
  UserCircleIcon,
  WalletIcon,
} from "@phosphor-icons/react/ssr";
import type { IconProps } from "@phosphor-icons/react";
import { HELP, HELP_TOPICS, answerText, type HelpTopicId } from "@/data/help";
import { FaqSearchField, FaqHashOpener } from "@/components/faq/faq-client";
import { faqPage, jsonLd, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  path: "/faq",
  title: "Help and FAQ: credit card benefits tracker | CreditDash",
  description:
    "How CreditDash tracks credit card credits: ticking, partial amounts, auto-fill, resets and the new year, plans and billing, and your account.",
});

const ICONS: Record<HelpTopicId, React.ComponentType<IconProps>> = {
  start: RocketLaunchIcon,
  wallet: WalletIcon,
  tracker: ListChecksIcon,
  autofill: LightningIcon,
  dates: CalendarBlankIcon,
  tools: CalculatorIcon,
  billing: CreditCardIcon,
  account: UserCircleIcon,
  privacy: ShieldCheckIcon,
};

const LINK =
  "rounded-control text-ink underline decoration-line underline-offset-4 transition-[text-decoration-color] duration-[var(--cd-dur-hover)] ease-out hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/**
 * The help centre (owner, 28 November 2026; it was one list of eight
 * questions). Topics first, as a grid to jump from, then every answer under
 * its topic, each folded to its question so the page can be scanned. Every
 * answer is still in the page (a closed <details> is in the HTML), and the
 * FAQPage JSON-LD repeats them word for word: both read data/help.ts.
 *
 * /faq#<id> opens and scrolls to that answer (FaqHashOpener), which is how
 * the site search and the answers' own links point at each other.
 */
export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(faqPage(HELP.map((a) => ({ question: a.question, answer: answerText(a) })))),
        }}
      />
      <FaqHashOpener />

      <div className="mx-auto w-full max-w-[1200px] px-4 pt-14 pb-20 sm:px-6 lg:px-10 lg:pt-20">
        <div className="max-w-[720px]">
          <h1 className="font-display text-[40px] leading-[1.02] tracking-[-0.045em] sm:text-[56px]">
            Help.
            <span className="block text-muted">Answered plainly.</span>
          </h1>
          <FaqSearchField />
        </div>

        {/* Topics to jump to. */}
        <nav aria-label="Help topics" className="mt-12">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HELP_TOPICS.map((topic) => {
              const Icon = ICONS[topic.id];
              const count = HELP.filter((a) => a.topic === topic.id).length;
              return (
                <li key={topic.id}>
                  <a
                    href={`#topic-${topic.id}`}
                    className="group flex h-full gap-3.5 rounded-widget border border-line bg-surface p-4 transition-[border-color,transform] duration-[var(--cd-dur-hover)] ease-out hover:border-muted active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-inner bg-panel text-ink">
                      <Icon size={20} />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[15px] font-medium">{topic.title}</span>
                        <span className="text-[12px] text-muted tabular-nums">{count}</span>
                      </span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-muted">{topic.blurb}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-16 grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16">
          {/* Where you are, on wide screens. */}
          <nav aria-label="Topics" className="hidden lg:block">
            <ul className="sticky top-28 space-y-1 text-[14px]">
              {HELP_TOPICS.map((topic) => (
                <li key={topic.id}>
                  <a
                    href={`#topic-${topic.id}`}
                    className="block rounded-inner px-2.5 py-1.5 text-muted transition-[background-color,color] duration-[var(--cd-dur-hover)] ease-out hover:bg-panel hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {topic.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0 space-y-14">
            {HELP_TOPICS.map((topic) => {
              const Icon = ICONS[topic.id];
              const articles = HELP.filter((a) => a.topic === topic.id);
              return (
                <section key={topic.id} id={`topic-${topic.id}`} aria-labelledby={`topic-${topic.id}-h`} className="scroll-mt-28">
                  <h2 id={`topic-${topic.id}-h`} className="flex items-center gap-2.5 text-[22px] font-medium tracking-[-0.02em]">
                    <Icon size={20} aria-hidden className="text-muted" />
                    {topic.title}
                  </h2>
                  <div className="mt-4 border-t border-line">
                    {articles.map((article) => (
                      <details key={article.id} id={article.id} className="group scroll-mt-28 border-b border-line">
                        <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-inner py-4 text-[16px] font-medium tracking-[-0.01em] transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
                          <h3 className="min-w-0">{article.question}</h3>
                          <PlusIcon
                            size={16}
                            aria-hidden
                            className="mt-1 shrink-0 text-muted transition-transform duration-[var(--cd-dur-menu)] ease-out group-open:rotate-45"
                          />
                        </summary>
                        <div className="max-w-[66ch] space-y-3 pb-5 text-[15px] leading-relaxed text-muted">
                          {article.answer.map((part, i) =>
                            Array.isArray(part) ? (
                              <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-line">
                                {part.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            ) : (
                              <p key={i}>{part}</p>
                            ),
                          )}
                          {article.links && article.links.length > 0 && (
                            <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[14px]">
                              {article.links.map((l) => (
                                <Link key={l.href} href={l.href} className={LINK}>
                                  {l.label}
                                </Link>
                              ))}
                            </p>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              );
            })}

            <section className="rounded-widget border border-line bg-panel px-5 py-6 sm:px-7">
              <h2 className="text-[17px] font-medium">Still stuck?</h2>
              <p className="mt-1 max-w-[56ch] text-[15px] leading-relaxed text-muted">
                Email{" "}
                <a href="mailto:hello@creditdash.co" className={LINK}>
                  hello@creditdash.co
                </a>{" "}
                with what you were trying to do. A person reads every message.
              </p>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
