"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useWallet } from "@/lib/data";
import { TRACKER_CARD_KEY, useStoredValue } from "@/lib/use-stored-value";
import { Button } from "@/components/ui/button";
import { HoldPanel } from "@/components/wallet/hold-this-card";

/** "In your wallet", when it is; else what the page showed already. */
export function HeldCard({ cardId, fallback }: { cardId: string; fallback: ReactNode }) {
  const held = useWallet().some((e) => e.card.id === cardId);
  const [, setTrackerCard] = useStoredValue(TRACKER_CARD_KEY);
  if (!held) return fallback;
  return (
    <HoldPanel title="In your wallet" text="Tick off its credits as you use them, and see what is left before each one resets.">
      <Button
        size="sm"
        nativeButton={false}
        render={<Link href="/tracker" onClick={() => setTrackerCard(cardId)} />}
      >
        Open tracker
      </Button>
    </HoldPanel>
  );
}
