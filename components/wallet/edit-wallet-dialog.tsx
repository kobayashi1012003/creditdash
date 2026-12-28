"use client";

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@base-ui/react/dialog";
import { ArrowCounterClockwiseIcon, XIcon } from "@phosphor-icons/react";
import {
  DndContext,
  DragOverlay,
  defaultDropAnimationSideEffects,
  type DropAnimation,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { WalletEntry } from "@/lib/data";
import { CardFace } from "@/components/ui/card-face";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, ConfirmDialogClose } from "@/components/ui/confirm-dialog";
import { useBackGuard } from "@/lib/use-back-guard";
import { cn } from "@/lib/cn";

/**
 * Edit, as one centred window: every card in a numbered slot, in the saved
 * order. Drag a card to another slot and the cards between move over by
 * one; nothing else moves, and nothing is saved until "Save changes", so a
 * slip of the finger is undone by Cancel. Cards marked for removal stay in
 * their slot, struck through, until then too.
 *
 * Slots are all one size, so a card always lands where it was dropped.
 * The old in-page edit sized each card by the chips under it, and cards of
 * different heights made the drop target jump (owner, 16 November 2026).
 */

/**
 * The drop: the lifted card glides into its slot on the app's ease-out
 * curve, and the slot's own card stays hidden until it lands, then takes
 * its place in the same frame. Before, the slot faded back in while the
 * lifted card was still travelling, and the two overlapped for a beat
 * (owner, 16 November 2026). The lifted card is no longer tilted or
 * scaled, so nothing snaps back when it settles.
 */
const DROP: DropAnimation = {
  duration: 200,
  easing: "cubic-bezier(0.23, 1, 0.32, 1)",
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } }),
};

/** Cards making room slide on the same curve, a little faster. */
const SHIFT = { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };

/** A slot is about 210px wide in the three-column dialog, 45vw on a phone. */
const SLOT_SIZES = "(max-width: 640px) 45vw, 210px";

export type WalletEdit = { order: string[]; removing: string[] };

export function EditWalletDialog({
  open,
  onOpenChange,
  entries,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: WalletEntry[];
  onSave: (edit: WalletEdit) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop
          className={cn(
            "fixed inset-0 z-50 bg-band/55",
            "transition-opacity duration-[var(--cd-dur-panel)] ease-out",
            "data-starting-style:opacity-0 data-ending-style:opacity-0",
          )}
        />
        <Dialog.Popup
          className={cn(
            "fixed inset-2 z-50 flex flex-col overflow-hidden rounded-widget border border-line bg-surface text-ink shadow-lifted",
            // From sm a centred window sized to its slots.
            "sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[min(820px,calc(100dvh-64px))] sm:w-[min(760px,calc(100vw-64px))]",
            "[--dlg-t:0px] sm:[--dlg-t:-50%] [--dlg-s:1]",
            "[transform:translate(var(--dlg-t),var(--dlg-t))_scale(var(--dlg-s))]",
            "transition-[opacity,transform] duration-[var(--cd-dur-panel)] ease-[var(--cd-ease-drawer)]",
            "data-starting-style:opacity-0 data-starting-style:[--dlg-s:0.96]",
            "data-ending-style:opacity-0 data-ending-style:[--dlg-s:0.96]",
            "focus-visible:outline-none",
          )}
        >
          {/* Mounted fresh on each open, so it starts from the saved order. */}
          {open && <Editor entries={entries} onSave={onSave} onDiscard={() => onOpenChange(false)} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Editor({
  entries,
  onSave,
  onDiscard,
}: {
  entries: WalletEntry[];
  onSave: (edit: WalletEdit) => void;
  onDiscard: () => void;
}) {
  const byId = new Map(entries.map((e) => [e.card.id, e]));
  const [order, setOrder] = useState(() => entries.map((e) => e.card.id));
  const [removing, setRemoving] = useState<string[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);

  const sensors = useSensors(
    // A mouse moves a few pixels before it drags, so a click stays a click.
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // A finger holds for a moment first, so a swipe still scrolls the list.
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );

  /*
   * Moving by keyboard, handled here and not by dnd-kit. Its keyboard
   * sensor works out a position on screen and looks for the slot under it,
   * which inside this transformed, scrolling window always came back as the
   * slot it started from (QA-22). Slots are a list, so the keys just move
   * the card along it.
   */
  const [picked, setPicked] = useState<{ id: string; from: string[] } | null>(null);
  const [said, setSaid] = useState("");
  const list = useRef<HTMLOListElement>(null);

  // Reordering moves the card's element in the page, which drops its focus.
  useLayoutEffect(() => {
    if (picked) list.current?.querySelector<HTMLElement>(`[data-slot="${picked.id}"]`)?.focus();
  }, [order, picked]);

  function onSlotKey(e: KeyboardEvent, id: string) {
    const at = order.indexOf(id);
    if (!picked) {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      setPicked({ id, from: order });
      setSaid(
        `Picked up ${nameOf(id)}, in slot ${at + 1} of ${order.length}. Use the arrow keys to move it, space to drop it, Escape to cancel.`,
      );
      return;
    }
    const to = {
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      Home: 0,
      End: order.length - 1,
    }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      if (to < 0 || to >= order.length || to === at) return;
      setOrder(arrayMove(order, at, to));
      setSaid(`${nameOf(id)} moved to slot ${to + 1}.`);
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      drop();
    } else if (e.key === "Escape") {
      // Cancels the move only; the window stays open.
      e.preventDefault();
      e.stopPropagation();
      setOrder(picked.from);
      setPicked(null);
      setSaid(`Move cancelled. ${nameOf(id)} put back in slot ${picked.from.indexOf(id) + 1}.`);
    }
  }

  /** Leaves the picked card where it is now. */
  function drop() {
    if (!picked) return;
    setSaid(`${nameOf(picked.id)} dropped in slot ${order.indexOf(picked.id) + 1}.`);
    setPicked(null);
  }

  const moved = order.some((id, i) => id !== entries[i]?.card.id);
  const changed = moved || removing.length > 0;
  const active = dragging ? byId.get(dragging) : undefined;

  // Back, on a phone above all, is how people close a window. With changes
  // not saved yet, ask before throwing them away (QA-31).
  const [leaving, setLeaving] = useState(false);
  useBackGuard(changed, () => setLeaving(true));

  // Said to screen readers in the card's name and slot, not its id.
  const nameOf = (id: unknown) => {
    const e = byId.get(String(id));
    return e ? (e.userCard.nickname ?? e.card.name) : "Card";
  };
  const slotOf = (id: unknown) => order.indexOf(String(id)) + 1;
  const announcements = {
    onDragStart: ({ active }: { active: { id: unknown } }) =>
      `Picked up ${nameOf(active.id)}, in slot ${slotOf(active.id)}.`,
    onDragOver: ({ active, over }: { active: { id: unknown }; over: { id: unknown } | null }) =>
      over ? `${nameOf(active.id)} is over slot ${slotOf(over.id)}.` : `${nameOf(active.id)} is not over a slot.`,
    onDragEnd: ({ active, over }: { active: { id: unknown }; over: { id: unknown } | null }) =>
      over ? `${nameOf(active.id)} dropped in slot ${slotOf(over.id)}.` : `${nameOf(active.id)} put back.`,
    onDragCancel: ({ active }: { active: { id: unknown } }) => `Move cancelled. ${nameOf(active.id)} put back.`,
  };

  function onDragStart(e: DragStartEvent) {
    setPicked(null);
    setDragging(String(e.active.id));
  }
  function onDragEnd(e: DragEndEvent) {
    setDragging(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setOrder((o) => arrayMove(o, o.indexOf(String(active.id)), o.indexOf(String(over.id))));
  }
  function toggle(id: string) {
    setRemoving((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  }

  return (
    <>
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 pt-5 pb-4 sm:px-6">
        <div>
          <Dialog.Title className="font-display text-2xl leading-tight">Edit wallet</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted">
            Drag a card to a new slot, or press space on one and use the arrow keys. Nothing changes until you save.
          </Dialog.Description>
        </div>
        <Dialog.Close
          aria-label="Close without saving"
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-pill border border-line text-muted",
            "transition-[color,border-color,transform] duration-[var(--cd-dur-press)] ease-out hover:border-muted hover:text-ink active:scale-[0.97]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          )}
        >
          <XIcon size={18} />
        </Dialog.Close>
      </div>

      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 [scrollbar-color:var(--cd-border)_transparent] [scrollbar-width:thin] sm:px-6">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          accessibility={{
            announcements,
            screenReaderInstructions: {
              draggable: "Press space to pick up this card, the arrow keys to move it, space again to drop it.",
            },
          }}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
        >
          <SortableContext items={order} strategy={rectSortingStrategy}>
            <ol ref={list} className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4">
              {order.map((id, i) => {
                const entry = byId.get(id);
                if (!entry) return null;
                return (
                  <Slot
                    key={id}
                    entry={entry}
                    position={i + 1}
                    marked={removing.includes(id)}
                    picked={picked?.id === id}
                    onToggle={() => toggle(id)}
                    onKeyDown={(e) => onSlotKey(e, id)}
                    onBlur={drop}
                  />
                );
              })}
            </ol>
          </SortableContext>
          {/* The lifted card follows the pointer above everything, and
              settles into its new slot on drop. Portalled to <body>: inside
              the window, whose transform makes it the containing block for
              fixed positioning, the overlay landed off the pointer and
              lagged behind it. */}
          {createPortal(
            <DragOverlay
              zIndex={60}
              dropAnimation={DROP}
            >
              {active ? (
                <div className="pointer-events-none rounded-card shadow-lifted">
                  <CardFace card={active.card} sizes={SLOT_SIZES} priority />
                </div>
              ) : null}
            </DragOverlay>,
            document.body,
          )}
        </DndContext>
        <p className="sr-only" aria-live="assertive">
          {said}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 sm:px-6">
        <p className="text-[13px] text-muted" aria-live="polite">
          {removing.length > 0
            ? `${removing.length} marked for removal`
            : moved
              ? "New order, not saved yet"
              : `${order.length} ${order.length === 1 ? "card" : "cards"}`}
        </p>
        <div className="flex gap-2">
          <Dialog.Close render={<Button variant="ghost" />}>Cancel</Dialog.Close>
          <Button disabled={!changed} onClick={() => onSave({ order, removing })}>
            Save changes
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Leave without saving?"
        actions={
          <>
            <ConfirmDialogClose render={<Button variant="ghost" />}>Keep editing</ConfirmDialogClose>
            <Button variant="destructive" onClick={onDiscard}>
              Discard changes
            </Button>
          </>
        }
      >
        <p>The changes you made to your wallet are not saved yet.</p>
      </ConfirmDialog>
    </>
  );
}

function Slot({
  entry,
  position,
  marked,
  picked,
  onToggle,
  onKeyDown,
  onBlur,
}: {
  entry: WalletEntry;
  position: number;
  marked: boolean;
  /** Picked up by keyboard. */
  picked: boolean;
  onToggle: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  onBlur: () => void;
}) {
  const { card, userCard } = entry;
  const name = userCard.nickname ?? card.name;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, transition: SHIFT });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className="min-w-0"
    >
      <div className="relative">
        {/* The slot's outline shows through where the card was lifted, so it
            reads as a place a card snaps into. */}
        <div
          aria-hidden
          className="absolute inset-0 rounded-card border-2 border-dashed border-line"
        />
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          data-slot={card.id}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          aria-pressed={picked}
          aria-label={`Move ${name}, slot ${position}`}
          className={cn(
            // No text selection, no iOS press-and-hold picture menu and no
            // image under the finger: the hold that starts a drag must
            // reach dnd-kit, not the browser.
            "relative cursor-grab touch-manipulation rounded-card select-none active:cursor-grabbing",
            "[-webkit-touch-callout:none] [&_img]:pointer-events-none",
            "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus",
            isDragging && "opacity-0",
            picked && "shadow-lifted focus-visible:outline-4",
          )}
        >
          <CardFace card={card} dimmed={marked} sizes={SLOT_SIZES} />
          <span
            aria-hidden
            className="pointer-events-none absolute top-2 left-2 grid h-6 min-w-6 place-items-center rounded-pill bg-bg/85 px-1.5 text-[12px] font-medium text-ink tabular-nums backdrop-blur-sm"
          >
            {position}
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className={cn("truncate text-[13px] font-medium", marked && "text-muted line-through")}>
          {name}
        </p>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={marked}
          aria-label={marked ? `Keep ${name}` : `Remove ${name}`}
          className={cn(
            "inline-flex h-7 shrink-0 items-center gap-1 rounded-control px-2 text-[12px] font-medium",
            "transition-[color,background-color,transform] duration-[var(--cd-dur-press)] ease-out active:scale-[0.97]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            marked
              ? "bg-panel text-ink hover:bg-line"
              : "text-muted hover:bg-panel hover:text-destructive",
          )}
        >
          {marked ? <ArrowCounterClockwiseIcon size={13} /> : <XIcon size={13} />}
          {marked ? "Keep" : "Remove"}
        </button>
      </div>
    </li>
  );
}
