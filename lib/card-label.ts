import type { Card } from "@/data/types";

/**
 * The card's accessible name. Names like "Amex Gold" or "Bilt Blue" already
 * say who issues them, so prefixing the issuer would read "American Express
 * Amex Gold". Other names ("Sapphire Reserve") get the issuer in front.
 */
const ISSUER_WORDS = [
  "amex",
  "american express",
  "chase",
  "capital one",
  "citi",
  "bilt",
  "delta",
  "hilton",
  "marriott",
  "united",
];

export function cardLabel(card: Pick<Card, "issuer" | "name">): string {
  const name = card.name.toLowerCase();
  const named = [card.issuer.toLowerCase(), ...ISSUER_WORDS].some(
    (w) => name === w || name.startsWith(`${w} `),
  );
  return named ? card.name : `${card.issuer} ${card.name}`;
}
