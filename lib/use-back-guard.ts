"use client";

import { useEffect, useRef } from "react";

/**
 * Stops the browser's Back from throwing away unsaved work (QA-31). While
 * `active`, a second history entry for the same page sits on top, so Back
 * lands on the page itself; `onBack` then asks what to do, and the entry is
 * put back in case the answer is to stay. When the work is saved or
 * discarded the extra entry is taken away again, so Back works as before.
 */
export function useBackGuard(active: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });

  useEffect(() => {
    if (!active) return;
    const push = () => window.history.pushState({ ...window.history.state, cdGuard: true }, "", window.location.href);
    push();
    const onPop = () => {
      push();
      latest.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (window.history.state?.cdGuard) window.history.back();
    };
  }, [active]);
}
