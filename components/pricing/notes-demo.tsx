"use client";

import { useId, useState } from "react";
import { NotepadIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";

const SAMPLE = [
  {
    name: "Resy dining",
    card: "Amex Platinum",
    note: "Look for the eligible mark on Resy before booking. Anniversary dinner goes on this one.",
  },
  { name: "Uber Cash", card: "Amex Gold", note: "Lapses at the end of the month. Use it on the airport ride." },
  { name: "Travel credit", card: "Chase Sapphire Reserve", note: "Parking and tolls count. No need to save it for a flight." },
  { name: "Airline fee credit", card: "Amex Platinum", note: "Pick the airline before the first bag fee. Tickets do not count." },
];

/**
 * Notes as the Tracker shows them: the first line under the credit, and the
 * whole note when opened. The box takes typing, and nothing is saved.
 */
export function NotesDemo() {
  const id = useId();
  const [open, setOpen] = useState(0);
  const [notes, setNotes] = useState(() => SAMPLE.map((s) => s.note));

  return (
    <ul className="divide-y divide-line rounded-widget border border-line bg-surface px-4 shadow-soft sm:px-5">
      {SAMPLE.map((s, i) => {
        const isOpen = open === i;
        return (
          <li key={s.name} className="py-4">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`${id}-${i}`}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="flex w-full items-start justify-between gap-4 rounded-control text-left transition-transform duration-[var(--cd-dur-press)] ease-out active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
            >
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">{s.name}</span>
                <span className="mt-0.5 block truncate text-[13px] text-muted">
                  {isOpen ? s.card : notes[i].split("\n")[0] || s.card}
                </span>
              </span>
              <NotepadIcon
                size={18}
                weight={notes[i] ? "fill" : "regular"}
                aria-hidden
                className={cn("mt-0.5 shrink-0", isOpen ? "text-ink" : "text-muted")}
              />
            </button>
            <div id={`${id}-${i}`} hidden={!isOpen} className="mt-3">
              <textarea
                aria-label={`Sample note on ${s.name}`}
                value={notes[i]}
                maxLength={400}
                rows={3}
                onChange={(e) => setNotes((all) => all.map((n, j) => (j === i ? e.target.value : n)))}
                className="block w-full resize-none rounded-inner border border-line bg-surface px-3.5 py-2.5 text-[16px] leading-relaxed transition-[border-color] duration-[var(--cd-dur-hover)] ease-out hover:border-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus md:text-[14px]"
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
