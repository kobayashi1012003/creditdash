"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { SparkleIcon } from "@phosphor-icons/react";
import { setNote, usePlan } from "@/lib/data";
import { NOTE_MAX } from "@/lib/data/schema";
import { hasFeature } from "@/lib/plan";
import { cn } from "@/lib/cn";

/** Saved this long after the last keystroke, so an account gets one write per pause. */
const SAVE_AFTER_MS = 600;

/**
 * A note: the general one (`cardId` null) or one credit's on one card. It
 * saves itself a moment after typing stops, and on leaving the box, so
 * there is no Save button to forget. Emptying it deletes the note.
 *
 * Premium writes notes. On Free the box says so, and any note kept from
 * Premium still shows, read only, rather than disappearing.
 */
export function NoteBox({
  cardId,
  creditId,
  value,
  label,
  placeholder,
  rows = 3,
  autoFocus = false,
  className,
}: {
  cardId: string | null;
  creditId: string | null;
  /** The saved text. */
  value: string;
  /** What the box is for, read by screen readers: "Note on Uber Cash". */
  label: string;
  placeholder: string;
  rows?: number;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const plan = usePlan();
  const canWrite = hasFeature(plan, "notes");
  const [draft, setDraft] = useState(value);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Typed and not yet sent, or sent and refused: still to be saved. */
  const pending = useRef<string | null>(null);
  /** Counts saves, so only the newest one reports how it went. */
  const sent = useRef(0);

  // Another tab or device changed the note: take it, unless this box holds
  // text of its own. A refused save puts the old text back in `value`, and
  // must not take what was typed with it.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if ((status === "idle" || status === "saved") && draft === seen) setDraft(value);
  }

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    const mine = ++sent.current;
    setStatus("saving");
    const held = await setNote(cardId, creditId, text);
    // Something newer was typed or sent meanwhile; that one reports.
    if (mine !== sent.current || pending.current !== null) return;
    // Refused: still to be saved, so the next edit, leaving the box or
    // leaving the page tries again (P2-07).
    if (!held) pending.current = text;
    setStatus(held ? "saved" : "failed");
  }, [cardId, creditId]);

  // Leaving mid-pause still saves. Moving to another screen unmounts the
  // box; hiding or closing the tab does not, so those are heard separately.
  useEffect(() => {
    const save = () => void flush();
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [flush]);

  if (!canWrite) {
    return (
      <div className={cn("rounded-inner border border-line bg-bg px-3.5 py-3", className)}>
        {value && (
          <p className="mb-2.5 text-[14px] leading-relaxed whitespace-pre-wrap">{value}</p>
        )}
        <p className="text-[13px] leading-relaxed text-muted">
          {value ? "Editing notes comes with Premium. " : "Notes come with Premium. "}
          <Link
            href="/settings#plan"
            className="inline-flex items-center gap-1 rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <SparkleIcon size={13} weight="fill" aria-hidden />
            See Premium
          </Link>
        </p>
      </div>
    );
  }

  const left = NOTE_MAX - draft.length;

  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        value={draft}
        rows={rows}
        // Never shorter than `rows` lines: `field-sizing` ignores `rows`.
        style={{ minHeight: `calc(${rows}lh + 1.25rem + 2px)` }}
        maxLength={NOTE_MAX}
        autoFocus={autoFocus}
        placeholder={placeholder}
        onChange={(e) => {
          setDraft(e.target.value);
          pending.current = e.target.value;
          setStatus("idle");
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => void flush(), SAVE_AFTER_MS);
        }}
        onBlur={() => void flush()}
        className={cn(
          // Grows with what is written, to most of a screen. A browser without
          // `field-sizing` keeps a box of `rows` lines that can be dragged taller.
          "field-sizing-content max-h-[60dvh]",
          "block w-full resize-y rounded-inner border border-line bg-surface px-3.5 py-2.5",
          // 16px on phones so iOS does not zoom into the box.
          "text-[16px] leading-relaxed text-ink placeholder:text-muted md:text-[14px]",
          "transition-[border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        )}
      />
      <p className="mt-1.5 flex justify-between gap-3 text-[12px] text-muted" aria-live="polite">
        <span className={cn(status === "failed" && "font-medium text-destructive")}>
          {status === "saving"
            ? "Saving"
            : status === "saved"
              ? "Saved"
              : status === "failed"
                ? "Not saved. Your text is kept here and tries again when you leave the box."
                : "Saves as you type"}
        </span>
        {left < 200 && <span className="tabular-nums">{left} characters left</span>}
      </p>
    </div>
  );
}
