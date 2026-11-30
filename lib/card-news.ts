import { BENEFIT_HISTORY, CARD_HISTORY } from "@/data/benefit-history";
import type { Card, UserCard } from "@/data/types";
import { unseenChanges, type CardChange } from "@/lib/card-changes";

export type { CardChange } from "@/lib/card-changes";

/** Changes to this wallet card's record since its holder last opened it. */
export function cardNews(card: Card, userCard: UserCard | undefined): CardChange[] {
  if (!userCard || card.pending) return [];
  return unseenChanges(
    card.credits,
    BENEFIT_HISTORY,
    CARD_HISTORY[card.id] ?? [],
    userCard.prefs?.changesSeen,
  );
}
