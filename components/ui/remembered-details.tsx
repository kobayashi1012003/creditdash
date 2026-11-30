"use client";

import type { ReactNode } from "react";
import { useStoredValue } from "@/lib/use-stored-value";

/**
 * A `<details>` that remembers being opened or closed in this browser
 * (owner, 30 November 2026: a fold closed on What's new came back open
 * after visiting another tab). `id` names it in storage, so give each fold
 * a stable one. Until the browser's choice is read, it shows
 * `defaultOpen`, which is what the server drew.
 */
export function RememberedDetails({
  id,
  defaultOpen = false,
  className,
  summary,
  children,
}: {
  id: string;
  defaultOpen?: boolean;
  className?: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const [stored, setStored] = useStoredValue(`creditdash:fold:${id}`);
  const open = stored === null ? defaultOpen : stored === "1";
  return (
    <details
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open;
        if (now !== open) setStored(now ? "1" : "0");
      }}
      className={className}
    >
      {summary}
      {children}
    </details>
  );
}
