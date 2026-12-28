"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRightIcon, NotepadIcon } from "@phosphor-icons/react";
import { useIsLoading, useNotes, useWallet, type WalletEntry } from "@/lib/data";
import { TRACKER_CARD_KEY, useStoredValue } from "@/lib/use-stored-value";
import { useRovingFocus } from "@/lib/use-roving-focus";
import { cn } from "@/lib/cn";
import { Widget } from "@/components/ui/widget";
import { CardFace } from "@/components/ui/card-face";
import { NoteBox } from "@/components/notes/note-box";

/**
 * The Notes page (owner, 28 November 2026): two views.
 *
 * - All notes: the general note, then every credit note in the wallet in
 *   one list, each labelled with its card and credit.
 * - By card: pick a card by its face, and see that card's notes, with
 *   every one of its credits listed so a note can be added here too.
 *
 * Credit notes are also written beside their credit in the Tracker.
 */

const EASE = [0.23, 1, 0.32, 1] as const;
type View = "all" | "card";

export function NotesView() {
  const notes = useNotes();
  const entries = useWallet();
  const isLoading = useIsLoading();
  const router = useRouter();
  const [, setTrackerCard] = useStoredValue(TRACKER_CARD_KEY);
  const [view, setView] = useState<View>("all");
  const [cardId, setCardId] = useState<string | null>(null);

  const views: { id: View; label: string }[] = [
    { id: "all", label: "All notes" },
    { id: "card", label: "By card" },
  ];
  const tabs = useRovingFocus(views.length, views.findIndex((v) => v.id === view), (i) => setView(views[i].id));

  if (isLoading) {
    return (
      <div aria-busy aria-live="polite" className="space-y-6">
        <span className="sr-only">Loading your notes</span>
        <div className="h-[220px] rounded-widget border border-line bg-surface" />
        <div className="h-[160px] rounded-widget border border-line bg-surface" />
      </div>
    );
  }

  const countFor = (entry: WalletEntry) => entry.card.credits.filter((c) => notes.credits[entry.card.id]?.[c.id]).length;
  const withNotes = entries.flatMap((entry) =>
    entry.card.credits
      .filter((c) => notes.credits[entry.card.id]?.[c.id])
      .map((credit) => ({ entry, credit })),
  );
  const chosen = entries.find((e) => e.card.id === cardId) ?? entries.find((e) => countFor(e) > 0) ?? entries[0];

  function openTracker(id: string) {
    setTrackerCard(id);
    router.push("/tracker");
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div role="tablist" aria-label="Notes" onKeyDown={tabs.onKeyDown} className="inline-flex rounded-inner border border-line p-1">
        {views.map((v, i) => (
          <button
            key={v.id}
            {...tabs.itemProps(i)}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={cn(
              "rounded-control px-4 py-1.5 text-[14px] transition-[background-color,color] duration-[var(--cd-dur-hover)] ease-out",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              view === v.id ? "bg-ink font-medium text-bg" : "text-muted hover:text-ink",
            )}
          >
            {v.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          role="tabpanel"
          initial={{ opacity: 0, transform: "translateY(6px)" }}
          animate={{ opacity: 1, transform: "translateY(0px)" }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE }}
          className="space-y-6"
        >
          {view === "all" ? (
            <>
              <Widget title="General">
                <NoteBox
                  cardId={null}
                  creditId={null}
                  value={notes.general}
                  label="General notes"
                  placeholder="Plans, reminders, which card to cancel before its fee comes around."
                  rows={5}
                />
              </Widget>

              <section aria-labelledby="credit-notes">
                <h2 id="credit-notes" className="font-display text-xl leading-tight">
                  On your credits
                </h2>
                {withNotes.length === 0 ? (
                  <EmptyCredits />
                ) : (
                  <ul className="mt-4 space-y-3">
                    {withNotes.map(({ entry, credit }) => {
                      const name = entry.userCard.nickname ?? entry.card.name;
                      return (
                        <li key={`${entry.card.id}:${credit.id}`} className="rounded-widget border border-line bg-surface p-4 shadow-soft sm:p-5">
                          <div className="mb-3 flex items-center gap-3">
                            <span className="w-10 shrink-0">
                              <CardFace card={entry.card} sizes="40px" />
                            </span>
                            <p className="min-w-0 text-[14px] leading-snug">
                              <span className="font-medium">{credit.name}</span>
                              <span className="block truncate text-[13px] text-muted">{name}</span>
                            </p>
                          </div>
                          <NoteBox
                            cardId={entry.card.id}
                            creditId={credit.id}
                            value={notes.credits[entry.card.id]?.[credit.id] ?? ""}
                            label={`Note on ${credit.name}, ${name}`}
                            placeholder="Empty this to delete the note."
                            rows={2}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          ) : entries.length === 0 ? (
            <p className="max-w-[56ch] text-[15px] leading-relaxed text-muted">
              Add a card in the{" "}
              <Link href="/wallet" className="rounded-control text-ink underline underline-offset-4">
                Wallet
              </Link>{" "}
              and its credits show here, ready for notes.
            </p>
          ) : (
            <>
              {/* The cards, as faces, each with its note count. */}
              <div className="-mx-4 overflow-x-auto px-4 pt-2 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0.5">
                <div className="flex w-max gap-4">
                  {entries.map((entry) => {
                    const on = entry.card.id === chosen?.card.id;
                    const n = countFor(entry);
                    return (
                      <button
                        key={entry.card.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setCardId(entry.card.id)}
                        className="group w-[104px] shrink-0 rounded-inner text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus sm:w-[120px]"
                      >
                        <span
                          className={cn(
                            "relative block transition-[transform,opacity] duration-[var(--cd-dur-panel)] ease-[var(--cd-ease-out)]",
                            on ? "-translate-y-1 opacity-100" : "opacity-50 group-hover:opacity-80",
                          )}
                        >
                          <CardFace card={entry.card} sizes="120px" />
                          {n > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-pill bg-ink px-1 text-[11px] font-semibold text-bg tabular-nums ring-2 ring-bg">
                              {n}
                            </span>
                          )}
                        </span>
                        <span className={cn("mt-2 block truncate text-[13px]", on ? "font-medium text-ink" : "text-muted")}>
                          {entry.userCard.nickname ?? entry.card.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {chosen && (
                <Widget
                  title={chosen.userCard.nickname ?? chosen.card.name}
                  action={
                    <button
                      type="button"
                      onClick={() => openTracker(chosen.card.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-control text-[13px] text-muted transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      Open in Tracker
                      <ArrowRightIcon size={13} aria-hidden />
                    </button>
                  }
                >
                  {chosen.card.credits.length === 0 ? (
                    <p className="text-sm text-muted">This card has no credits to note.</p>
                  ) : (
                    <ul className="space-y-5">
                      {chosen.card.credits.map((credit) => (
                        <li key={credit.id}>
                          <p className="mb-2 text-[15px]">{credit.name}</p>
                          <NoteBox
                            cardId={chosen.card.id}
                            creditId={credit.id}
                            value={notes.credits[chosen.card.id]?.[credit.id] ?? ""}
                            label={`Note on ${credit.name}, ${chosen.userCard.nickname ?? chosen.card.name}`}
                            placeholder="Add a note"
                            rows={2}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </Widget>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function EmptyCredits() {
  return (
    <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-muted">
      Notes on a credit show here too. Add one with the notepad button{" "}
      <NotepadIcon size={15} aria-hidden className="inline-block align-[-2px] text-ink" /> beside any credit in
      the{" "}
      <Link
        href="/tracker"
        className="rounded-control text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        Tracker
      </Link>
      , or under By card.
    </p>
  );
}
