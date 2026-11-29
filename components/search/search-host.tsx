"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { OPEN_SEARCH_EVENT, type OpenSearchDetail } from "@/lib/open-search";

/**
 * The site search's home in a layout. Tiny on its own: the dialog, the
 * search code and the index load the first time the search opens (or a
 * trigger is hovered), never in a page's first scripts.
 *
 * Opens on Ctrl+K or Cmd+K anywhere, on "/" when not typing in a field, and
 * on the open-search event every trigger sends.
 */
const SearchDialog = dynamic(() => import("@/components/search/search-dialog").then((m) => m.SearchDialog), {
  ssr: false,
});

export function SearchHost() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [initial, setInitial] = useState<OpenSearchDetail>({});

  useEffect(() => {
    function show(detail: OpenSearchDetail = {}) {
      setInitial(detail);
      setMounted(true);
      setOpen(true);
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

  if (!mounted) return null;
  return <SearchDialog open={open} onOpenChange={setOpen} initial={initial} />;
}
