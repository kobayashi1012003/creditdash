"use client";

import { useState } from "react";
import { ALL_CARDS, CARDS } from "@/data/cards.seed";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardFace } from "@/components/ui/card-face";
import { searchCatalog } from "@/lib/data";
import { cn } from "@/lib/cn";
import { ignoreSecondClick } from "@/lib/ignore-second-click";
import { usd } from "@/lib/format";

/**
 * The card catalog, in tabs by bank with a search inside the chosen tab,
 * with several cards picked at once and added in one press. A large
 * centred window (owner, 30 November 2026; it was a side panel), near full
 * screen on a phone, like the card details window. Cards are grouped by
 * bank, A to Z, and A to Z within each bank. The Wallet and Compare both use it; they differ only in
 * what is left out, how many may be picked and what confirming does.
 */
export function AddCardSheet({
  open,
  onOpenChange,
  exclude,
  max = Infinity,
  limitNote,
  title = "Add cards",
  verb = "Add",
  onConfirm,
  includePending = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Cards that cannot be picked: already in the wallet, already compared. */
  exclude: ReadonlySet<string>;
  /** How many may be picked this time. */
  max?: number;
  /** Shown once `max` is reached, saying why nothing more can be picked. */
  limitNote?: string;
  title?: string;
  /** The confirm button's verb: "Add 2 cards", "Compare 2 cards". */
  verb?: string;
  onConfirm: (cardIds: string[]) => Promise<void> | void;
  /** Offer cards added before their data. The Wallet does; Compare cannot. */
  includePending?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [bank, setBank] = useState<string>(ALL);
  const source = includePending ? ALL_CARDS : CARDS;
  const banks = banksOf(source);
  const matches = sortByBank(searchCatalog(query, exclude, source));
  const results = bank === ALL ? matches : matches.filter((c) => c.issuer === bank);
  // A search that finds nothing in this bank but something elsewhere says so.
  const elsewhere = bank !== ALL && results.length === 0 ? matches.length : 0;
  const full = picked.length >= max;
  const tabs = [ALL, ...banks];
  const { onKeyDown, itemProps } = useRovingFocus(tabs.length, tabs.indexOf(bank), (i) =>
    setBank(tabs[i]),
  );

  function close() {
    setQuery("");
    setBank(ALL);
    setPicked([]);
    onOpenChange(false);
  }

  function toggle(id: string) {
    setPicked((p) =>
      p.includes(id) ? p.filter((x) => x !== id) : p.length >= max ? p : [...p, id],
    );
  }

  async function confirm() {
    ignoreSecondClick();
    setBusy(true);
    await onConfirm(picked);
    setBusy(false);
    close();
  }

  const n = picked.length;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <Dialog.Portal>
        <Dialog.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-band/55",
            "transition-opacity duration-[var(--cd-dur-panel)] ease-out",
            "data-starting-style:opacity-0 data-ending-style:opacity-0",
          )}
        />
        <Dialog.Popup
          className={cn(
            "fixed inset-2 z-50 flex flex-col overflow-hidden rounded-widget border border-line bg-surface text-ink shadow-lifted sm:inset-5",
            // From lg a centred window. Position and the entrance scale share
            // one transform, so the scale does not throw away the centring.
            "lg:inset-auto lg:top-1/2 lg:left-1/2 lg:h-[min(820px,calc(100dvh-64px))] lg:w-[min(880px,calc(100vw-96px))]",
            "[--dlg-t:0px] lg:[--dlg-t:-50%] [--dlg-s:1]",
            "[transform:translate(var(--dlg-t),var(--dlg-t))_scale(var(--dlg-s))]",
            "transition-[opacity,transform] duration-[var(--cd-dur-panel)] ease-[var(--cd-ease-drawer)]",
            "data-starting-style:opacity-0 data-starting-style:[--dlg-s:0.96]",
            "data-ending-style:opacity-0 data-ending-style:[--dlg-s:0.96]",
            "focus-visible:outline-none",
          )}
        >
        <div className="border-b border-line px-5 pt-5 pb-4 sm:px-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <Dialog.Title className="font-display text-[24px] leading-none">{title}</Dialog.Title>
            <div className="flex items-center gap-3">
              {n > 0 && (
                <span className="text-[13px] tabular-nums text-muted" aria-live="polite">
                  {n} selected
                </span>
              )}
              <Dialog.Close
                aria-label="Close"
                className={cn(
                  "grid size-9 place-items-center rounded-pill border border-line text-muted",
                  "transition-[color,border-color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.97]",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                )}
              >
                <XIcon size={16} />
              </Dialog.Close>
            </div>
          </div>
          {/* Banks as tabs. A row that scrolls sideways on a phone; relative
              so anything sr-only inside stays inside it. */}
          <div
            role="tablist"
            aria-label="Banks"
            onKeyDown={onKeyDown}
            className="relative -mx-5 flex gap-1 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-7 sm:px-7 lg:mx-0 lg:flex-wrap lg:px-0"
          >
            {tabs.map((b, i) => {
              const on = b === bank;
              const count = (b === ALL ? source : source.filter((c) => c.issuer === b)).filter(
                (c) => !exclude.has(c.id),
              ).length;
              return (
                <button
                  key={b}
                  {...itemProps(i)}
                  type="button"
                  role="tab"
                  id={`bank-tab-${i}`}
                  aria-selected={on}
                  aria-controls="bank-panel"
                  onClick={() => setBank(b)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-control border px-3 py-1.5 text-[13px] font-medium",
                    "transition-[background-color,border-color,color,transform] duration-[var(--cd-dur-press)] ease-out",
                    "active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                    on ? "border-ink bg-ink text-surface" : "border-line text-muted hover:border-muted hover:text-ink",
                  )}
                >
                  {b === ALL ? "All" : shortBank(b)}
                  <span className={cn("tabular-nums", on ? "text-surface/70" : "text-muted/80")}>{count}</span>
                </button>
              );
            })}
          </div>
          <div className="relative mt-3 lg:max-w-sm">
            <MagnifyingGlassIcon
              size={15}
              className="pointer-events-none absolute inset-y-0 left-2.5 my-auto text-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bank === ALL ? "Search cards" : `Search ${shortBank(bank)} cards`}
              aria-label="Search cards"
              className="h-9 rounded-inner pl-8 text-[16px] md:text-[13px]"
            />
          </div>
        </div>

        <div
          id="bank-panel"
          role="tabpanel"
          aria-labelledby={`bank-tab-${tabs.indexOf(bank)}`}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-7"
        >
          {full && limitNote && (
            <p className="mb-3 rounded-inner bg-panel px-3.5 py-2.5 text-[13px] leading-relaxed text-muted">
              {limitNote}
            </p>
          )}
          {results.length === 0 ? (
            <div className="py-6 text-sm leading-relaxed text-muted">
              <p>
                {query.trim()
                  ? `No ${bank === ALL ? "" : `${shortBank(bank)} `}card matches "${query.trim()}".`
                  : bank === ALL
                    ? "Every card in the catalog is already here."
                    : `Every ${shortBank(bank)} card in the catalog is already here.`}
              </p>
              {elsewhere > 0 && (
                <button
                  type="button"
                  onClick={() => setBank(ALL)}
                  className="mt-2 rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {elsewhere === 1 ? "1 match" : `${elsewhere} matches`} at other banks
                </button>
              )}
              {query.trim() && (
                <p className="mt-2">
                  <a
                    href="mailto:hello@creditdash.co?subject=Please%20add%20my%20card"
                    className="rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    Can&apos;t find your card? Email us
                  </a>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupByBank(results).map(([issuer, cards]) => (
                <section key={issuer} aria-label={issuer}>
                  {/* Bank headings only where banks are mixed. */}
                  {bank === ALL && (
                    <h3 className="mb-2.5 text-[13px] font-medium text-muted">{issuer}</h3>
                  )}
                  <ul className="grid gap-2 md:grid-cols-2">
                    {cards.map((card) => {
                      const on = picked.includes(card.id);
                      const blocked = !on && full;
                      return (
                      <li key={card.id}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`${card.name}, ${card.issuer}, ${
                            card.pending
                              ? "details coming soon"
                              : card.annualFee === 0
                                ? "no fee"
                                : `${usd(card.annualFee)} a year`
                          }`}
                          disabled={blocked}
                          onClick={() => toggle(card.id)}
                          className={cn(
                            "flex w-full items-center gap-3.5 rounded-inner border p-3 text-left",
                            "transition-[border-color,background-color,transform,opacity] duration-[var(--cd-dur-press)] ease-out",
                            "active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                            "disabled:pointer-events-none disabled:opacity-40",
                            on ? "border-[var(--cd-mint-ink)] bg-mint/40" : "border-line hover:border-muted",
                          )}
                        >
                          <span className="w-16 shrink-0">
                            <CardFace card={card} sizes="64px" />
                          </span>
                          {/* Name and issuer wrap rather than truncate: a card the
                              reader cannot fully see is a card they cannot choose. */}
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] leading-snug">{card.name}</span>
                            <span className="block text-[13px] text-muted">
                              {card.issuer},{" "}
                              {card.pending
                                ? "details coming soon"
                                : card.annualFee === 0
                                  ? "no fee"
                                  : `${usd(card.annualFee)} a year`}
                            </span>
                          </span>
                          <Tick on={on} />
                        </button>
                      </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-line px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7 lg:justify-end">
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button className="flex-1 lg:flex-none" onClick={confirm} disabled={n === 0 || busy}>
            {n > 0 ? `${verb} ${n} ${n === 1 ? "card" : "cards"}` : max === 0 ? "No room for more cards" : "Pick cards to add"}
          </Button>
        </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The selection mark: an empty ring, or a green circle with a check. */
export function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-6 shrink-0 place-items-center rounded-pill border",
        "transition-[background-color,border-color,transform] duration-[var(--cd-dur-press)] ease-out",
        on
          ? "scale-100 border-transparent bg-[var(--cd-mint-ink)] text-surface"
          : "border-line bg-surface",
      )}
    >
      <CheckIcon
        size={13}
        weight="bold"
        className={cn(
          "transition-[opacity,transform] duration-[var(--cd-dur-press)] ease-out",
          on ? "scale-100 opacity-100" : "scale-[0.95] opacity-0",
        )}
      />
    </span>
  );
}

export const ALL = "all";

/** Banks A to Z, then cards A to Z within each bank. */
export function sortByBank<T extends { issuer: string; name: string }>(cards: readonly T[]): T[] {
  return [...cards].sort(
    (a, b) => a.issuer.localeCompare(b.issuer) || a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
}

/** Sorted cards split by bank, in order. */
function groupByBank<T extends { issuer: string }>(cards: readonly T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const c of cards) groups.set(c.issuer, [...(groups.get(c.issuer) ?? []), c]);
  return [...groups];
}

/** Banks in the list, A to Z, the same order the cards are grouped in. */
export function banksOf(cards: readonly { issuer: string }[]): string[] {
  return [...new Set(cards.map((c) => c.issuer))].sort((a, b) => a.localeCompare(b));
}

/** Tab labels people actually say. */
export function shortBank(issuer: string): string {
  if (issuer === "American Express") return "Amex";
  if (issuer === "Bank of America") return "BofA";
  return issuer;
}
