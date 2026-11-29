"use client";

import { useEffect } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { openSearch, warmSearch } from "@/lib/open-search";
import { cn } from "@/lib/cn";

/**
 * The FAQ page's search: looks like a field, opens the site search, so
 * the page and the header share one search and one set of filters.
 */
export function FaqSearchField() {
  return (
    <button
      type="button"
      onClick={() => openSearch()}
      onPointerEnter={warmSearch}
      onFocus={warmSearch}
      className={cn(
        "mt-8 flex h-14 w-full items-center gap-3 rounded-inner border border-line bg-surface px-4 text-left text-[16px] text-muted shadow-soft",
        "transition-[border-color,color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted active:scale-[0.995]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
      )}
    >
      <MagnifyingGlassIcon size={19} aria-hidden />
      <span className="flex-1">Search help, cards and pages</span>
      <span className="hidden text-[13px] sm:inline">Try &ldquo;auto-fill January&rdquo;</span>
    </button>
  );
}

/**
 * Opens the answer named in the address (/faq#autofill-hidden) and scrolls
 * to it, on load and whenever the hash changes (the search and the
 * answers' own links set it).
 */
export function FaqHashOpener() {
  useEffect(() => {
    function open() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const el = document.getElementById(id);
      if (!(el instanceof HTMLDetailsElement)) return;
      el.open = true;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      el.querySelector("summary")?.focus({ preventScroll: true });
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
