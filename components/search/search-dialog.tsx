"use client";

import { Dialog } from "@base-ui/react/dialog";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRightIcon,
  CornersOutIcon,
  MagnifyingGlassIcon,
  QuestionIcon,
  XIcon,
} from "@phosphor-icons/react";
import { getCard } from "@/data/cards.seed";
import { HELP_TOPICS } from "@/data/help";
import { CardFace } from "@/components/ui/card-face";
import { SEARCH_ENTRIES, SEARCH_FILTERS, SUGGESTED } from "@/lib/search-index";
import { prepare, search, type SearchEntry } from "@/lib/search";
import type { OpenSearchDetail } from "@/lib/open-search";
import { cn } from "@/lib/cn";

/**
 * The site search (owner, 28 November 2026), after Stripe's and Supabase's
 * docs search: one field, filter chips under it (Cards, Pages, and each
 * help topic), results grouped by kind, and the keyboard in charge (arrows
 * move, Enter opens, Escape closes). Everything runs on the device; the
 * index is the catalog plus the help centre (lib/search-index.ts).
 *
 * With nothing typed: suggested answers, or with a chip picked, everything
 * under it, so the chips double as a way to browse ("Billing" lists every
 * billing answer).
 */

const PREPARED = prepare(SEARCH_ENTRIES);
const BY_ID = new Map(SEARCH_ENTRIES.map((e) => [e.id, e]));

const GROUP_ORDER: { kind: SearchEntry["kind"]; label: string; max: number }[] = [
  { kind: "card", label: "Cards", max: 5 },
  { kind: "page", label: "Pages", max: 4 },
  { kind: "help", label: "Help", max: 8 },
];

export function SearchDialog({
  open,
  onOpenChange,
  initial,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: OpenSearchDetail;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const inputRef = useRef<HTMLInputElement>(null);
  const focusOnMount = useCallback((el: HTMLInputElement | null) => {
    inputRef.current = el;
    if (el && document.activeElement !== el) el.focus();
  }, []);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState(initial.query ?? "");
  const [filter, setFilter] = useState(initial.filter ?? "all");
  const [active, setActive] = useState(0);

  // Each opening starts from what the trigger asked for.
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setQuery(initial.query ?? "");
    setFilter(initial.filter ?? "all");
    setActive(0);
  }

  const sections = useMemo(() => {
    const inFilter = (e: SearchEntry) => filter === "all" || e.group === filter;
    if (!query.trim()) {
      if (filter === "all") {
        const items = SUGGESTED.map((id) => BY_ID.get(id)).filter((e): e is SearchEntry => Boolean(e));
        return [{ label: "Suggested", items }];
      }
      return [{ label: SEARCH_FILTERS.find((f) => f.id === filter)?.label ?? "", items: SEARCH_ENTRIES.filter(inFilter) }];
    }
    const hits = search(PREPARED, query, 80).map((h) => h.entry).filter(inFilter);
    if (filter !== "all") return [{ label: "Results", items: hits.slice(0, 40) }];
    return GROUP_ORDER.map((g) => ({
      label: g.label,
      items: hits.filter((e) => e.kind === g.kind).slice(0, g.max),
    })).filter((s) => s.items.length > 0);
  }, [query, filter]);

  const flat = sections.flatMap((s) => s.items);
  const current = Math.min(active, Math.max(flat.length - 1, 0));

  // Keep the highlighted row in view as the arrows move it.
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function go(entry: SearchEntry) {
    onOpenChange(false);
    const [path, hash] = entry.href.split("#");
    if (hash && path === pathname) {
      // Same page: set the hash so the page opens and scrolls to it.
      if (window.location.hash === `#${hash}`) window.dispatchEvent(new HashChangeEvent("hashchange"));
      else window.location.hash = hash;
      return;
    }
    router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive(flat.length === 0 ? 0 : (current + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(flat.length === 0 ? 0 : (current - 1 + flat.length) % flat.length);
    } else if (e.key === "Enter" && flat[current]) {
      e.preventDefault();
      go(flat[current]);
    }
  }

  let index = -1;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-band/45",
            "transition-opacity duration-[var(--cd-dur-pop)] ease-out",
            "data-starting-style:opacity-0 data-ending-style:opacity-0",
          )}
        />
        <Dialog.Popup
          initialFocus={inputRef}
          className={cn(
            "fixed inset-x-2 top-2 z-50 mx-auto flex max-h-[min(640px,calc(100dvh-16px))] max-w-[640px] flex-col overflow-hidden rounded-widget border border-line bg-surface text-ink shadow-lifted",
            "sm:inset-x-4 sm:top-[12vh] sm:max-h-[min(600px,76vh)]",
            "origin-top transition-[opacity,transform] duration-[var(--cd-dur-pop)] ease-out",
            "data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-ending-style:scale-[0.97] data-ending-style:opacity-0",
            "focus-visible:outline-none",
          )}
        >
          <Dialog.Title className="sr-only">Search CreditDash</Dialog.Title>
          <div className="flex items-center gap-1.5 border-b border-line px-4">
            <MagnifyingGlassIcon size={18} aria-hidden className="shrink-0 text-muted" />
            <input
              // The first opening mounts the dialog already open, when its
              // own initial focus does not run, so the field takes the
              // cursor itself the moment it appears (each opening mounts it).
              ref={focusOnMount}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search cards, pages and help"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={flat[current] ? `${listId}-${current}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              className="h-14 min-w-0 flex-1 bg-transparent px-2 text-[16px] focus-visible:outline-offset-[-2px] placeholder:text-muted"
            />
            <Dialog.Close
              aria-label="Close search"
              className="grid size-8 shrink-0 place-items-center rounded-pill text-muted transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <XIcon size={16} />
            </Dialog.Close>
          </div>

          {/* Filters: one row, scrolling sideways on a phone. */}
          <div className="relative border-b border-line">
            <div role="group" aria-label="Filter results" className="flex gap-1.5 overflow-x-auto px-3 py-2.5 [scrollbar-width:none]">
              {SEARCH_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => {
                    setFilter(f.id);
                    setActive(0);
                    inputRef.current?.focus();
                  }}
                  className={cn(
                    "shrink-0 rounded-control border px-2.5 py-1 text-[13px]",
                    "transition-[background-color,border-color,color,transform] duration-[var(--cd-dur-hover)] ease-out active:scale-[0.97]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                    filter === f.id ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-muted hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
            {flat.length === 0 ? (
              <NoResults query={query} onFaq={() => go({ id: "faq", kind: "page", group: "pages", title: "", href: "/faq" })} />
            ) : (
              sections.map((section) => (
                <div key={section.label} role="group" aria-label={section.label} className="mb-1">
                  <p className="px-2.5 pt-2 pb-1.5 text-[12px] font-medium text-muted">{section.label}</p>
                  {section.items.map((entry) => {
                    index++;
                    const i = index;
                    return (
                      <Row
                        key={entry.id}
                        id={`${listId}-${i}`}
                        index={i}
                        entry={entry}
                        active={i === current}
                        onHover={() => setActive(i)}
                        onPick={() => go(entry)}
                      />
                    );
                  })}
                </div>
              ))
            )}

            {!query.trim() && filter === "all" && (
              <div className="mt-2 border-t border-line px-2.5 pt-3 pb-1">
                <p className="pb-2 text-[12px] font-medium text-muted">Browse help by topic</p>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                  {HELP_TOPICS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setFilter(t.id);
                        setActive(0);
                        inputRef.current?.focus();
                      }}
                      className="rounded-inner px-2.5 py-2 text-left text-[13px] text-ink transition-colors duration-[var(--cd-dur-hover)] ease-out hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {t.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-[12px] text-muted sm:flex">
            <span>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> to move
            </span>
            <span>
              <Kbd>Enter</Kbd> to open
            </span>
            <span>
              <Kbd>Esc</Kbd> to close
            </span>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Row({
  id,
  index,
  entry,
  active,
  onHover,
  onPick,
}: {
  id: string;
  index: number;
  entry: SearchEntry;
  active: boolean;
  onHover: () => void;
  onPick: () => void;
}) {
  const card = entry.kind === "card" ? getCard(entry.id.slice(5)) : undefined;
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      data-index={index}
      onPointerMove={onHover}
      onClick={onPick}
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-inner px-2.5 py-2",
        active ? "bg-panel" : "bg-transparent",
      )}
    >
      <span aria-hidden className="grid w-11 shrink-0 place-items-center">
        {card ? (
          <span className="block w-11">
            <CardFace card={card} sizes="44px" />
          </span>
        ) : entry.kind === "page" ? (
          <span className="grid size-8 place-items-center rounded-inner border border-line text-muted">
            <CornersOutIcon size={15} />
          </span>
        ) : (
          <span className="grid size-8 place-items-center rounded-inner border border-line text-muted">
            <QuestionIcon size={15} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[14px] leading-snug font-medium">{entry.title}</span>
        {entry.subtitle && <span className="block truncate text-[12.5px] text-muted">{entry.subtitle}</span>}
      </span>
      <ArrowRightIcon size={14} aria-hidden className={cn("shrink-0 text-muted", active ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

function NoResults({ query, onFaq }: { query: string; onFaq: () => void }) {
  return (
    <div className="px-3 py-8 text-center">
      <p className="text-[15px] font-medium">Nothing found{query.trim() ? ` for "${query.trim()}"` : ""}</p>
      <p className="mx-auto mt-1.5 max-w-[40ch] text-[13px] leading-relaxed text-muted">
        Try fewer words, or a card or page name. Every answer is also on the{" "}
        <button type="button" onClick={onFaq} className="rounded-control text-ink underline underline-offset-4">
          help page
        </button>
        , or email{" "}
        <a href="mailto:hello@creditdash.co" className="rounded-control text-ink underline underline-offset-4">
          hello@creditdash.co
        </a>
        .
      </p>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded-control border border-line px-1.5 py-px font-sans text-[11px]">{children}</kbd>;
}
