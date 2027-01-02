"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { NotepadIcon } from "@phosphor-icons/react";
import { useMediaQuery } from "@/lib/use-media-query";
import { Segmented } from "@/components/ui/segmented";

const NOTES = [
  { credit: "Resy credit", about: "Amex Gold, $50 twice a year", text: "Look for the eligible mark on Resy before booking. Saving the second half for our anniversary dinner." },
  { credit: "Uber Cash", about: "Amex Gold, $10 a month", text: "Added the card in the Uber app. Whatever is left is gone at the end of the month." },
  { credit: "Travel credit", about: "Sapphire Reserve, $300 a year", text: "Parking, tolls and trains all count. No need to hold it back for a flight." },
];

const HOLD_MS = 3200;

/** A hand's rhythm: quick inside a word, a beat after a space, longer after a sentence. */
function delayAfter(text: string, typed: number) {
  const last = text[typed - 1];
  if (typed === 0) return 500;
  if (last === "." || last === ",") return 320;
  if (last === " ") return 70;
  // Uneven but the same every time, so nothing depends on chance.
  return 32 + ((typed * 37) % 29);
}

/**
 * A credit's note being typed, in the Tracker's own note box: the text, the
 * caret, and "Saving" then "Saved" once it stops. The whole note is laid
 * out from the start with the untyped part unseen, so lines never rewrap.
 */
export function NotesTyped() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(0);
  const [touring, setTouring] = useState(true);
  const [saved, setSaved] = useState(false);
  const note = NOTES[index];
  const shown = still ? note.text.length : typed;
  const done = shown >= note.text.length;

  useEffect(() => {
    if (!inView || still) return;
    let timer = 0;
    if (typed < note.text.length) {
      timer = window.setTimeout(() => setTyped(typed + 1), delayAfter(note.text, typed));
    } else if (!saved) {
      timer = window.setTimeout(() => setSaved(true), 700);
    } else if (touring) {
      timer = window.setTimeout(() => open((index + 1) % NOTES.length), HOLD_MS);
    }
    return () => window.clearTimeout(timer);
  }, [inView, still, typed, saved, touring, index, note.text]);

  function open(next: number) {
    setIndex(next);
    setTyped(0);
    setSaved(false);
  }

  return (
    <div ref={ref} className="rounded-widget bg-panel p-4 sm:p-7">
      <Segmented
        label="Credit"
        options={NOTES.map((n) => n.credit)}
        selected={index}
        onSelect={(i) => {
          setTouring(false);
          open(i);
        }}
        className="bg-surface"
      />
      <div className="mt-4 rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-6">
        <div key={index} className="flex items-start justify-between gap-4 animate-in fade-in duration-300">
          <div>
            <p className="font-display text-[19px] leading-tight tracking-[-0.02em]">{note.credit}</p>
            <p className="mt-1 text-[13px] text-muted">{note.about}</p>
          </div>
          <NotepadIcon size={18} weight="fill" aria-hidden className="mt-0.5 shrink-0" />
        </div>
        <p className="sr-only">Sample note: {note.text}</p>
        <div aria-hidden className="mt-4 min-h-[calc(5lh+1.75rem)] rounded-inner border border-muted px-4 py-3.5 text-[16px] leading-relaxed sm:min-h-[calc(3lh+1.75rem)]">
          {note.text.slice(0, shown)}
          {!still && <span className="cd-caret -mr-px inline-block h-[1.1em] w-px translate-y-[0.2em] bg-ink" />}
          <span className="opacity-0">{note.text.slice(shown)}</span>
        </div>
        <p aria-hidden className="mt-2 text-[12px] text-muted">
          {still || saved ? "Saved" : done ? "Saving" : "Saves as you type"}
        </p>
      </div>
    </div>
  );
}
