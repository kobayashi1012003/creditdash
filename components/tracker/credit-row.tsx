"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, InfoIcon, LightningIcon, NotepadIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import type { CardCredit } from "@/data/types";
import { creditStateIn, resetPhrase, type Anniversary, type CreditState } from "@/lib/credits";
import { cycleLabel } from "@/lib/credits/reset";
import type { CreditUsage } from "@/lib/data/schema";
import { confirmCredit, setCreditUsed, useCreditNote } from "@/lib/data";
import { money, usd, usdExact } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CheckmarkRow } from "@/components/ui/checkmark-row";
import { CreditConditions } from "@/components/ui/credit-conditions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NoteBox } from "@/components/notes/note-box";
import { Tip } from "@/components/ui/tooltip";
import { useToday } from "@/lib/use-today";

/**
 * Months sit in a tight grid, a row of twelve once there is room. Longer
 * periods get wider slots spread across the row, each captioned with the
 * months it covers.
 */
const SLOT_LAYOUT: Record<CardCredit["period"], string> = {
  monthly: "grid grid-cols-[repeat(6,minmax(0,2.5rem))] gap-x-1.5 gap-y-3 md:grid-cols-[repeat(12,minmax(0,2.5rem))]",
  quarterly: "grid max-w-md grid-cols-4 gap-2",
  semiannual: "grid max-w-xs grid-cols-2 gap-3",
  annual: "grid max-w-[12rem] grid-cols-1",
};

/** How often a credit pays, for a past year's line ("$10 a month, Jan to Dec 2025"). */
const PER: Record<CardCredit["period"], string> = {
  monthly: "a month",
  quarterly: "a quarter",
  semiannual: "twice a year",
  annual: "a year",
};

/**
 * One credit: the period slots, what has been used, and when it resets.
 *
 * Tapping a slot marks the whole credit used, which is the common case.
 * Partial amounts get their own view rather than a long-press or a popover,
 * because they are typed, not tapped, and typing wants a real input.
 */
export function CreditRow({
  cardId,
  credit,
  anniversary,
  usage,
  tint,
  autoFill = false,
  year = null,
}: {
  cardId: string;
  credit: CardCredit;
  /** The UserCard: its anniversary, and its prefs for auto-filled periods. */
  anniversary: Anniversary;
  usage: CreditUsage;
  /** Filled slots' colour: the user's choice or the category's. */
  tint: string;
  /** Ticked automatically as each period opens (Premium). */
  autoFill?: boolean;
  /** A past year to show and fill in, or null for what runs now. */
  year?: number | null;
}) {
  const [editing, setEditing] = useState(false);
  const [noting, setNoting] = useState(false);
  const note = useCreditNote(cardId, credit.id);
  const state = creditStateIn(credit, anniversary, usage, year);
  const past = year !== null && year !== new Date().getFullYear();
  const assumedKeys = state.windows.filter((_, i) => state.assumed[i]).map((w) => w.key);
  // How many days the open period has left.
  const open = !past && state.currentIndex !== -1 ? state.windows[state.currentIndex] : null;
  // Midday of today's local date, from the hook that moves on at midnight.
  const todayIso = useToday();
  const nowMs = todayIso ? new Date(`${todayIso}T12:00:00`).getTime() : null;
  const daysLeft = open && nowMs !== null ? Math.max(1, Math.ceil((open.end.getTime() - nowMs) / 86_400_000)) : null;

  // A period set by hand is the user's own record, no longer a guess.
  const set = (key: string, amount: number) => {
    void setCreditUsed(credit.id, key, amount);
    if (assumedKeys.includes(key)) void confirmCredit(cardId, credit.id, [key]);
  };

  return (
    <li>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {/* The credit's name is the row's heading: larger than the lines
                around it so a long list scans by name (owner, 30 November
                2026). No category dot; the name carries it. */}
            <p className="truncate font-display text-[18px] leading-tight tracking-[-0.02em] sm:text-[19px]">
              {credit.name}
            </p>
            <CreditConditions credit={credit} compact />
            {autoFill && !past && (
              <Tip label="Auto-fill ticks this credit as each period opens.">
                <button
                  type="button"
                  aria-label="Auto-fill is on for this credit"
                  className="grid size-6 place-items-center rounded-control text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
                >
                  <LightningIcon size={14} weight="fill" />
                </button>
              </Tip>
            )}
            {!past && (
              <Tip label={`Resets ${resetPhrase(credit, anniversary).replace(/^(a month|a quarter|twice a year|a year),?\s*/, "").replace(/^resets\s*/, "")}`}>
                <button
                  type="button"
                  aria-label={`${usd(credit.amount)} ${resetPhrase(credit, anniversary)}`}
                  className="grid size-6 place-items-center rounded-control text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
                >
                  <InfoIcon size={14} />
                </button>
              </Tip>
            )}
          </div>
          <p className="mt-0.5 text-[13px] text-muted">
            {usd(credit.amount)} {PER[credit.period]}
            {past && `, ${cycleLabel(state.windows)}`}
            {/* Only while something is left to use: a period already marked
                used, by hand or by auto-fill, needs no warning. */}
            {state.expiringSoon &&
              state.currentIndex !== -1 &&
              (state.used[state.currentIndex] ?? 0) < credit.amount && (
                <>
                  {" · "}
                  <span className="text-ink">
                    {daysLeft === null ? `${state.windows[state.currentIndex].label} ends soon` : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`}
                  </span>
                </>
              )}
          </p>
          {/* The note's first line, so a note is seen without opening it.
              A button: tapping it opens the note. */}
          {note && !noting && (
            <button
              type="button"
              onClick={() => setNoting(true)}
              className="mt-1 flex max-w-full items-center gap-1.5 rounded-control text-left text-[13px] text-muted transition-colors duration-[var(--cd-dur-hover)] ease-out hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <NotepadIcon size={13} weight="fill" aria-hidden className="shrink-0" />
              <span className="truncate">{note.split("\n")[0]}</span>
            </button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <p className="mr-1.5 text-[13px] tabular-nums text-muted">
            <span className="text-ink">{money(state.usedTotal)}</span> of {usd(state.available)}
            {state.assumedTotal > 0 && <span className="sr-only">, including {money(state.assumedTotal)} auto-filled</span>}
          </p>
          <Tip label={noting ? "Close note" : note ? "Open note" : "Add a note"}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setNoting((n) => !n)}
              aria-expanded={noting}
              aria-label={noting ? `Close the note on ${credit.name}` : note ? `Open the note on ${credit.name}` : `Add a note to ${credit.name}`}
              className={cn(note && "text-ink")}
            >
              <NotepadIcon size={16} weight={note ? "fill" : "regular"} />
            </Button>
          </Tip>
          <Tip label={editing ? "Done" : "Enter amounts"}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setEditing((e) => !e)}
              aria-pressed={editing}
              aria-label={editing ? `Finish editing amounts for ${credit.name}` : `Enter exact amounts for ${credit.name}`}
              className={cn(editing && "bg-panel text-ink")}
            >
              {editing ? <CheckIcon size={16} weight="bold" /> : <PencilSimpleIcon size={16} />}
            </Button>
          </Tip>
        </div>
      </div>

      {editing ? (
        <AmountGrid
          credit={credit}
          state={state}
          onSet={set}
        />
      ) : (
        <CheckmarkRow
          name={credit.name}
          assumed={(i) => state.assumed[i]}
          period={credit.period}
          used={state.used}
          amount={credit.amount}
          tint={tint}
          currentIndex={state.currentIndex}
          // An auto-filled box unticks like any other: the easy way to say
          // "I did not use this one". Its auto-filled mark goes with it.
          onToggle={(i) =>
            set(state.windows[i].key, state.used[i] >= credit.amount ? 0 : credit.amount)
          }
          ended={(i) => state.offered[i] === false}
          slotLabel={(i) => state.windows[i]?.label ?? `Period ${i + 1}`}
          caption={(i) => {
            const label = state.windows[i]?.label ?? "";
            return credit.period === "monthly" ? label.slice(0, 3) : label;
          }}
          className={SLOT_LAYOUT[credit.period]}
        />
      )}

      {noting && (
        <NoteBox
          cardId={cardId}
          creditId={credit.id}
          value={note}
          label={`Note on ${credit.name}`}
          placeholder="Anything worth remembering: where it works, what you booked, a code."
          autoFocus
          className="mt-4 max-w-xl"
        />
      )}

    </li>
  );
}

/**
 * A labelled input per period. Partial amounts are the point of this view, so
 * it shows dollars rather than a checkbox, and the current period is marked
 * because that is the one someone is almost always editing.
 */
function AmountGrid({
  credit,
  state,
  onSet,
}: {
  credit: CardCredit;
  state: CreditState;
  onSet: (key: string, amount: number) => void;
}) {
  return (
    <div
      className={cn(
        "grid gap-2",
        credit.period === "monthly"
          ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
          : credit.period === "quarterly"
            ? "grid-cols-2 sm:grid-cols-4"
            : "grid-cols-1 sm:grid-cols-2",
      )}
    >
      {state.windows.map((window, i) => {
        const isCurrent = i === state.currentIndex;
        return (
          <div key={window.key}>
            <label
              htmlFor={`amt-${credit.id}-${window.key}`}
              className={cn(
                "mb-1 block text-[12px]",
                isCurrent ? "text-ink" : "text-muted",
              )}
            >
              {window.label}
              {isCurrent && " · now"}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-2.5 grid place-items-center text-[13px] text-muted">
                $
              </span>
              <AmountField
                id={`amt-${credit.id}-${window.key}`}
                max={credit.amount}
                stored={state.used[i] ?? 0}
                ariaLabel={`${window.label}, of ${usdExact(credit.amount)}`}
                onSave={(amount) => onSet(window.key, amount)}
                className={cn(
                  "h-9 rounded-inner pl-6 tabular-nums",
                  isCurrent && "border-muted",
                )}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** How long typing must pause before an amount saves. */
const AMOUNT_SAVE_DELAY_MS = 600;

/**
 * One period's amount. What is typed stays as typed (so "0.50" can be
 * entered) and saves after a pause, on leaving the field, and when the field
 * goes away, never once per keystroke (QA-24, P2-09). It is clamped to the
 * credit's amount when it saves; leaving the field then shows the stored
 * value.
 */
function AmountField({
  id,
  max,
  stored,
  ariaLabel,
  onSave,
  className,
}: {
  id: string;
  max: number;
  stored: number;
  ariaLabel: string;
  onSave: (amount: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const waiting = useRef<{ timer: ReturnType<typeof setTimeout>; text: string } | null>(null);
  const latest = useRef({ onSave, max });
  useEffect(() => {
    latest.current = { onSave, max };
  });

  // Reads only refs, so the unmount cleanup below can call it safely.
  const flush = useCallback(() => {
    const w = waiting.current;
    if (!w) return;
    clearTimeout(w.timer);
    waiting.current = null;
    const raw = Number(w.text);
    const { onSave: write, max: cap } = latest.current;
    write(Math.min(cap, Math.max(0, Number.isFinite(raw) ? raw : 0)));
  }, []);

  useEffect(() => () => flush(), [flush]);

  return (
    <Input
      id={id}
      type="number"
      inputMode="decimal"
      min={0}
      max={max}
      step="0.01"
      value={draft ?? (stored ? String(stored) : "")}
      placeholder="0"
      aria-label={ariaLabel}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        if (waiting.current) clearTimeout(waiting.current.timer);
        waiting.current = { text, timer: setTimeout(flush, AMOUNT_SAVE_DELAY_MS) };
      }}
      onBlur={() => {
        flush();
        setDraft(null);
      }}
      className={className}
    />
  );
}
