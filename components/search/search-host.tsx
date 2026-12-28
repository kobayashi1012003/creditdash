"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import type { SearchDialog as Dialog } from "@/components/search/search-dialog";
import { OPEN_SEARCH_EVENT, warmSearch, type OpenSearchDetail } from "@/lib/open-search";

/**
 * The site search's home in a layout. Tiny on its own: the dialog, the
 * search code and the index load the first time the search opens (or a
 * trigger is hovered), never in a page's first scripts. With a mouse, where
 * the shortcut is likely, it is fetched once the browser is idle; and if it
 * is still on its way when the search opens, a plain field takes the typing
 * and hands it over (QA-06).
 *
 * Opens on Ctrl+K or Cmd+K anywhere, on "/" when not typing in a field, and
 * on the open-search event every trigger sends.
 */
export function SearchHost() {
  const [open, setOpen] = useState(false);
  const [SearchDialog, setSearchDialog] = useState<typeof Dialog | null>(null);
  const [initial, setInitial] = useState<OpenSearchDetail>({});
  /** Typed into the stand-in field before the dialog arrived. */
  const early = useRef<string | null>(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    if (typeof window.requestIdleCallback !== "function") {
      const timer = window.setTimeout(warmSearch, 2000);
      return () => window.clearTimeout(timer);
    }
    const idle = window.requestIdleCallback(warmSearch);
    return () => window.cancelIdleCallback(idle);
  }, []);

  useEffect(() => {
    function show(detail: OpenSearchDetail = {}) {
      early.current = null;
      setInitial(detail);
      setOpen(true);
      void import("@/components/search/search-dialog").then((m) => {
        const typed = early.current;
        early.current = null;
        if (typed !== null) setInitial((d) => ({ ...d, query: typed }));
        setSearchDialog(() => m.SearchDialog);
      });
    }
    function onEvent(e: Event) {
      show((e as CustomEvent<OpenSearchDetail>).detail ?? {});
    }
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
        return;
      }
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const t = e.target as HTMLElement | null;
        const typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
        if (!typing) {
          e.preventDefault();
          show();
        }
      }
    }
    window.addEventListener(OPEN_SEARCH_EVENT, onEvent);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, onEvent);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (SearchDialog) return <SearchDialog open={open} onOpenChange={setOpen} initial={initial} />;
  if (!open) return null;
  return (
    <StandIn
      query={initial.query}
      onType={(text) => {
        early.current = text;
      }}
      onClose={() => setOpen(false)}
    />
  );
}

/** The dialog's field, where the dialog will be, for the moment it takes to load. */
function StandIn({
  query,
  onType,
  onClose,
}: {
  query?: string;
  onType: (text: string) => void;
  onClose: () => void;
}) {
  const focus = useCallback((el: HTMLInputElement | null) => el?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 bg-band/45" onPointerDown={onClose}>
      <div
        className="absolute inset-x-2 top-2 mx-auto flex max-w-[640px] items-center gap-1.5 rounded-widget border border-line bg-surface px-4 shadow-lifted sm:inset-x-4 sm:top-[12vh]"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <MagnifyingGlassIcon size={18} aria-hidden className="shrink-0 text-muted" />
        <input
          ref={focus}
          defaultValue={query}
          onChange={(e) => onType(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
          }}
          aria-label="Search cards, pages and help"
          placeholder="Search cards, pages and help"
          autoComplete="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 bg-transparent px-2 text-[16px] text-ink focus-visible:outline-offset-[-2px] placeholder:text-muted"
        />
      </div>
    </div>
  );
}
