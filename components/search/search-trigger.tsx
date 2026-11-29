"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useSyncExternalStore } from "react";
import { openSearch, warmSearch } from "@/lib/open-search";
import { cn } from "@/lib/cn";

/** "⌘K" on Apple devices, "Ctrl K" elsewhere; nothing on the server. */
function useShortcutLabel(): string {
  return useSyncExternalStore(
    () => () => {},
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K"),
    () => "",
  );
}

/**
 * Opens the site search. `pill` is a wide button that reads "Search" with
 * the shortcut; `icon` is a round icon button for tight headers.
 */
export function SearchTrigger({
  variant = "pill",
  className,
  label = "Search",
}: {
  variant?: "pill" | "icon";
  className?: string;
  label?: string;
}) {
  const shortcut = useShortcutLabel();
  const common = {
    type: "button" as const,
    onClick: () => openSearch(),
    onPointerEnter: warmSearch,
    onFocus: warmSearch,
  };

  if (variant === "icon") {
    return (
      <button
        {...common}
        aria-label={label}
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-pill border border-line text-muted",
          "transition-[border-color,color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.97]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          className,
        )}
      >
        <MagnifyingGlassIcon size={18} />
      </button>
    );
  }

  return (
    <button
      {...common}
      className={cn(
        "flex h-10 items-center gap-2 rounded-inner border border-line bg-surface px-3 text-[14px] text-muted",
        "transition-[border-color,color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.98]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className,
      )}
    >
      <MagnifyingGlassIcon size={16} aria-hidden />
      <span className="flex-1 text-left">{label}</span>
      {shortcut && (
        <kbd className="rounded-control border border-line px-1.5 py-px font-sans text-[11.5px] text-muted">{shortcut}</kbd>
      )}
    </button>
  );
}
