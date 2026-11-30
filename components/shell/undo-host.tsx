"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, XIcon } from "@phosphor-icons/react";
import { redo, undo, useHistory } from "@/lib/data";
import { cn } from "@/lib/cn";

/** How long the bar stays after a change, unless the pointer is on it. */
const SHOW_MS = 5000;

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

/**
 * Undo and redo for the whole app (owner, 30 November 2026): Ctrl+Z or
 * Cmd+Z, Ctrl+Shift+Z or Ctrl+Y anywhere outside a text field (where the
 * field's own undo applies), and a bar after each change saying what
 * happened, with the way back. The bar sits above the phone's tab bar and
 * fades after a few seconds; the sidebar's buttons and the page header's
 * on phones stay.
 */
export function UndoHost() {
  const history = useHistory();
  const event = history.event;
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [hovering, setHovering] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || typing(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        void undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        void redo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Fade the bar a few seconds after each event, unless it is being used.
  useEffect(() => {
    if (!event || hovering) return;
    timer.current = setTimeout(() => setDismissed(event.id), SHOW_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [event, hovering]);

  const open = event !== null && event.id !== dismissed;
  const back = event?.kind !== "undone";
  const canAct = back ? history.canUndo : history.canRedo;

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4",
        "bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] lg:bottom-6 lg:pl-[232px]",
      )}
    >
      <div
        role="status"
        aria-live="polite"
        aria-hidden={!open}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        className={cn(
          "flex max-w-[min(520px,100%)] items-center gap-1 rounded-widget bg-ink py-1.5 pr-1.5 pl-4 text-[14px] text-surface shadow-lifted",
          "transition-[opacity,transform] duration-[var(--cd-dur-pop)] ease-out",
          open ? "pointer-events-auto opacity-100" : "translate-y-2 scale-[0.97] opacity-0",
        )}
      >
        <span className="min-w-0 truncate pr-2">
          {event
            ? event.kind === "undone"
              ? `Undone: ${event.label}`
              : event.kind === "redone"
                ? `Redone: ${event.label}`
                : event.label
            : ""}
        </span>
        {canAct && (
          <button
            type="button"
            tabIndex={open ? 0 : -1}
            onClick={() => void (back ? undo() : redo())}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-control px-2.5 font-medium",
              "transition-[background-color,transform] duration-[var(--cd-dur-press)] ease-out hover:bg-surface/15 active:scale-[0.97]",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-surface",
            )}
          >
            {back ? <ArrowCounterClockwiseIcon size={15} /> : <ArrowClockwiseIcon size={15} />}
            {back ? "Undo" : "Redo"}
          </button>
        )}
        <button
          type="button"
          tabIndex={open ? 0 : -1}
          aria-label="Close"
          onClick={() => event && setDismissed(event.id)}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-control text-surface/70",
            "transition-[background-color,color,transform] duration-[var(--cd-dur-press)] ease-out hover:bg-surface/15 hover:text-surface active:scale-[0.97]",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-surface",
          )}
        >
          <XIcon size={14} />
        </button>
      </div>
    </div>
  );
}

const noop = () => () => {};

/** Apple keyboards say Cmd. Read after hydration, so the server's Ctrl stands until then. */
function useIsMac(): boolean {
  return useSyncExternalStore(
    noop,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );
}

/**
 * Undo and redo buttons that stay put: in the sidebar, and in the page
 * header on phones. Disabled when there is nothing to undo or redo; the
 * tooltip says what would change.
 */
export function UndoButtons({ className, size = "md" }: { className?: string; size?: "sm" | "md" }) {
  const h = useHistory();
  const mac = useIsMac();
  const mod = mac ? "Cmd" : "Ctrl";
  const items = [
    {
      label: "Undo",
      Icon: ArrowCounterClockwiseIcon,
      on: h.canUndo,
      what: h.undoLabel,
      keys: `${mod}+Z`,
      run: undo,
    },
    {
      label: "Redo",
      Icon: ArrowClockwiseIcon,
      on: h.canRedo,
      what: h.redoLabel,
      keys: mac ? "Cmd+Shift+Z" : "Ctrl+Y",
      run: redo,
    },
  ];
  return (
    <div className={cn("flex gap-1.5", className)}>
      {items.map(({ label, Icon, on, what, keys, run }) => (
        <button
          key={label}
          type="button"
          disabled={!on}
          onClick={() => void run()}
          aria-label={on && what ? `${label}: ${what}` : label}
          title={on && what ? `${label}: ${what} (${keys})` : `${label} (${keys})`}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-inner border border-line bg-surface text-muted",
            "transition-[border-color,color,transform,opacity] duration-[var(--cd-dur-hover)] ease-out",
            "enabled:hover:border-muted enabled:hover:text-ink enabled:active:scale-[0.97]",
            "disabled:opacity-40",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            size === "sm" ? "size-10 rounded-pill" : "h-9 flex-1 text-[13px]",
          )}
        >
          <Icon size={size === "sm" ? 17 : 15} />
          {size === "md" && label}
        </button>
      ))}
    </div>
  );
}

/**
 * The page header's undo and redo on phones, where there is no sidebar:
 * only once there is something to undo or redo, so a fresh page stays
 * clean.
 */
export function PhoneUndo({ className }: { className?: string }) {
  const h = useHistory();
  if (!h.canUndo && !h.canRedo) return null;
  return <UndoButtons size="sm" className={className} />;
}
