/**
 * What each change does to the saved wallet, as plain functions of the state.
 * The same rules as the website's writes in lib/data/index.ts. Imports are
 * relative with their extension so `node --test` runs the tests directly.
 */
import { getCard } from "../../../data/cards.seed.ts";
import type { UserCard } from "../../../data/types";
import { localDate } from "../../../lib/credits/autofill.ts";
import type { Persisted } from "../../../lib/data/schema";
import { cardLimit } from "../../../lib/plan.ts";

const byOrder = (a: UserCard, b: UserCard) => a.sortOrder - b.sortOrder;

/** Adds cards at the end, in the order given, up to the plan's limit. */
export function addCards(state: Persisted, cardIds: string[], now: Date): Persisted {
  const held = new Set(state.userCards.map((c) => c.cardId));
  const fresh = [...new Set(cardIds)].filter((id) => !held.has(id) && getCard(id));
  const room = Math.max(0, cardLimit(state.profile.plan) - state.userCards.length);
  const adding = fresh.slice(0, room);
  if (adding.length === 0) return state;
  const today = localDate(now);
  return {
    ...state,
    userCards: [
      ...[...state.userCards].sort(byOrder).map((c, i) => ({ ...c, sortOrder: i })),
      ...adding.map((cardId, i) => ({
        cardId,
        openedOn: today,
        anniversaryMonth: now.getMonth() + 1,
        sortOrder: state.userCards.length + i,
        // Only changes after today are news to someone who added it today.
        prefs: { changesSeen: today },
      })),
    ],
  };
}

/** Puts the cards in this order. Any card not named keeps its place after them. */
export function setOrder(state: Persisted, cardIds: string[]): Persisted {
  const place = new Map(cardIds.map((id, i) => [id, i]));
  const at = (c: UserCard) => place.get(c.cardId) ?? cardIds.length + c.sortOrder;
  const userCards = [...state.userCards].sort((a, b) => at(a) - at(b)).map((c, i) => ({ ...c, sortOrder: i }));
  const before = [...state.userCards].sort(byOrder);
  if (userCards.every((c, i) => c.cardId === before[i].cardId)) return state;
  return { ...state, userCards };
}

/** Removes cards with their credit history and notes, as the website does. */
export function removeCards(state: Persisted, cardIds: string[]): Persisted {
  const going = new Set(cardIds);
  if (!state.userCards.some((c) => going.has(c.cardId))) return state;
  const credits = new Set(cardIds.flatMap((id) => getCard(id)?.credits.map((c) => c.id) ?? []));
  return {
    ...state,
    userCards: state.userCards
      .filter((c) => !going.has(c.cardId))
      .sort(byOrder)
      .map((c, i) => ({ ...c, sortOrder: i })),
    creditUsage: Object.fromEntries(Object.entries(state.creditUsage).filter(([id]) => !credits.has(id))),
    notes: {
      ...state.notes,
      credits: Object.fromEntries(Object.entries(state.notes.credits).filter(([id]) => !going.has(id))),
    },
  };
}
