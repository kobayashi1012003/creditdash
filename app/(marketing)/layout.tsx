import Link from "next/link";
import { GeistMono } from "geist/font/mono";
import { Wordmark } from "@/components/shell/wordmark";
import { ThemeToggle } from "@/components/theme-toggle";
import { SkipLink } from "@/components/shell/skip-link";
import { cn } from "@/lib/cn";
import { AccountButton, DashboardButton } from "@/components/landing/session-buttons";
import { MarketingNav } from "@/components/landing/marketing-nav";
import { HomeLink } from "@/components/landing/home-link";
import { SearchHost } from "@/components/search/search-host";
import { SearchTrigger } from "@/components/search/search-trigger";
import { QuestionIcon } from "@phosphor-icons/react/ssr";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/wallet", label: "Dashboard" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

const FOOTER = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/pricing", label: "Pricing" },
      { href: "/about", label: "About" },
      { href: "/faq", label: "Help and FAQ" },
      { href: "/cards", label: "All cards" },
    ],
  },
  {
    // Sign in, and the demo's front door. The demo's other pages are
    // reached from its own navigation.
    title: "Account",
    links: [
      { href: "/signin", label: "Sign in" },
      { href: "/wallet", label: "Try the demo" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
      { href: "mailto:hello@creditdash.co", label: "hello@creditdash.co" },
    ],
  },
];

const LINK =
  "rounded-control underline-offset-4 transition-colors duration-[var(--cd-dur-hover)] ease-out hover:underline focus-visible:outline-2 focus-visible:outline-offset-4";

/**
 * Public pages. No sidebar, no tab bar. Geist Mono loads here only, for the
 * measurements and axis labels on these pages, so the app never pays for it.
 *
 * `flex-1`, not `min-h-full`: <body> has a minimum height, not a height, so a
 * percentage of it is nothing and a short page left a white band under the
 * black footer.
 */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={cn(GeistMono.variable, "flex flex-1 flex-col")}>
      <SkipLink />
      {/* Black in both themes, like the hero beneath it on the home page
          (owner, 28 November 2026): `.dark` scopes the dark tokens. */}
      <header className="dark sticky top-0 z-30 bg-bg/85 text-ink backdrop-blur-md">
        <div className="mx-auto flex h-[76px] w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 xl:gap-6">
          <HomeLink className="shrink-0 rounded-control text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
            <Wordmark className="h-[26px] sm:h-8 lg:h-7 xl:h-8" />
          </HomeLink>
          <MarketingNav items={NAV} linkClassName={LINK} />
          <div className="flex items-center gap-2 sm:gap-3 lg:gap-2 xl:gap-3">
            <SearchTrigger className="hidden w-[160px] xl:flex" />
            <SearchTrigger variant="icon" className="xl:hidden" />
            {/* Help, where everyone looks: the footer alone was missed
                (owner, 30 November 2026). */}
            <Link
              href="/faq"
              aria-label="Help and FAQ"
              title="Help and FAQ"
              className={cn(
                // From sm: a phone's header has no room, and search finds Help.
                "hidden size-10 shrink-0 place-items-center rounded-pill border border-line text-muted sm:grid",
                "transition-[border-color,color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.97]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              )}
            >
              <QuestionIcon size={18} />
            </Link>
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <AccountButton size="sm" className="hidden sm:inline-flex" />
            <DashboardButton size="sm" />
          </div>
        </div>
        <MarketingNav items={NAV} linkClassName={LINK} row />
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <SearchHost />

      <footer className="bg-band text-band-ink">
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-14 pb-10 sm:px-6 lg:px-10">
          <div className="grid gap-10 border-t border-band-line pt-12 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div>
              <Wordmark className="h-10 sm:h-12" />
              <p className="mt-5 max-w-[42ch] text-[13px] leading-relaxed text-band-muted">
                Not financial advice. Card details are checked against each
                issuer but change often. Confirm anything that matters with
                your issuer.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
              {FOOTER.map((group) => (
                <nav key={group.title} aria-label={group.title}>
                  <p className="text-[13px] font-medium">{group.title}</p>
                  {/* Wider apart under a finger, for a 44px tap area each. */}
                  <ul className="mt-4 space-y-2.5 text-[13px] pointer-coarse:space-y-[26px]">
                    {group.links.map(({ href, label }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          className={cn(
                            LINK,
                            "text-band-muted hover:text-band-ink focus-visible:outline-band-ink",
                            // Tap area at least 24px tall (WCAG 2.5.8) without
                            // changing the spacing; neighbours do not overlap.
                            "relative after:absolute after:-inset-x-1 after:-inset-y-[5px] after:content-[''] pointer-coarse:after:-inset-y-[13px]",
                          )}
                        >
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
          <p className="mt-14 text-[13px] text-band-muted">
            CreditDash. No ads, no bank links.
          </p>
        </div>
      </footer>
    </div>
  );
}
