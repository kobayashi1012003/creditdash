import type { Metadata } from "next";
import Link from "next/link";
import { CARDS } from "@/data/cards.seed";
import { CardFace } from "@/components/ui/card-face";
import { cardPageSlug, issuerAnchor, pageMetadata } from "@/lib/seo";
import { usd } from "@/lib/format";

export const metadata: Metadata = pageMetadata({
  path: "/cards",
  title: "Credit cards CreditDash tracks | CreditDash",
  description: `All ${CARDS.length} credit cards in CreditDash, by issuer, each with its earn rates, credits, perks and fee checked against the issuer's own terms.`,
});

/** Every card with data, by issuer, most cards first (as the add sheet's tabs). */
function byIssuer() {
  const groups = new Map<string, typeof CARDS>();
  for (const card of CARDS) groups.set(card.issuer, [...(groups.get(card.issuer) ?? []), card]);
  return [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

export default function CardsPage() {
  const groups = byIssuer();
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
      <h1 className="font-display text-[40px] leading-[1.02] tracking-[-0.045em] sm:text-[52px]">
        Every card.
        <span className="block text-muted">Checked against its issuer.</span>
      </h1>

      <nav aria-label="Issuers" className="mt-8 flex flex-wrap gap-2">
        {groups.map(([issuer, cards]) => (
          <a
            key={issuer}
            href={`#${issuerAnchor(issuer)}`}
            className="rounded-control border border-line px-3 py-1.5 text-[13px] text-muted transition-[border-color,color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {issuer} <span className="tabular-nums">{cards.length}</span>
          </a>
        ))}
      </nav>

      <div className="mt-12 space-y-14">
        {groups.map(([issuer, cards]) => (
          <section key={issuer} id={issuerAnchor(issuer)} aria-labelledby={`${issuerAnchor(issuer)}-h`} className="scroll-mt-28">
            <h2 id={`${issuerAnchor(issuer)}-h`} className="border-b border-line pb-3 text-[20px] font-medium tracking-[-0.015em]">
              {issuer}
            </h2>
            <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
              {cards.map((card) => (
                <li key={card.id}>
                  <Link
                    href={`/cards/${cardPageSlug(card)}`}
                    className="group block rounded-inner focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
                  >
                    <span className="block transition-transform duration-[var(--cd-dur-hover)] ease-out group-hover:-translate-y-0.5 group-active:scale-[0.98]">
                      <CardFace card={card} sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 260px" />
                    </span>
                    <span className="mt-3 block text-[15px] font-medium">{card.name}</span>
                    <span className="block text-[13px] text-muted">
                      {card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
