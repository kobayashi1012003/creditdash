import Link from "next/link";
import { PlusIcon } from "@phosphor-icons/react/ssr";
import type { HELP } from "@/data/help";

type Article = (typeof HELP)[number];

const LINK =
  "rounded-control text-ink underline decoration-line underline-offset-4 transition-[text-decoration-color] duration-[var(--cd-dur-hover)] ease-out hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/**
 * One help answer as a fold: the question, then the answer and its links
 * when opened. The FAQ and the pricing page both draw answers this way, from
 * data/help.ts, so the same question never reads two ways. `id` makes it a
 * `/faq#<id>` target; leave it off where the FAQ already owns that id.
 */
export function HelpAnswer({ article, anchor = false }: { article: Article; anchor?: boolean }) {
  return (
    <details id={anchor ? article.id : undefined} className="group scroll-mt-28 border-b border-line">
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
  );
}
