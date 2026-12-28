import { rateText } from "@/data/programs";
import { CATEGORY_LABELS, type Category } from "@/lib/categories";
import type { Ranked } from "@/lib/calculators/engine";

/**
 * Why the first card won, in the website's words (AnswerLine there). A rate
 * that only applies through one channel always says the anywhere rate too.
 */
export function answerText({ card, rate, multiplier, boosted }: Ranked, category: Category): string {
  const earns = `earns ${rateText(card.program, multiplier)} on ${CATEGORY_LABELS[category].toLowerCase()}`;
  if (boosted && rate.boost) return `${earns} ${rate.boost.where}, ${rateText(card.program, rate.multiplier)} elsewhere.`;
  if (rate.source === "rotating") return `${earns} this quarter, once activated.`;
  if (rate.source === "chosen") return `${earns}, your chosen category.`;
  return `${earns}.`;
}
