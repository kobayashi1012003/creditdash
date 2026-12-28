"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { ReactNode } from "react";
import { DashboardButton, useSignedIn } from "@/components/landing/session-buttons";
import { Button } from "@/components/ui/button";

/** Reads the wallet, so it is fetched for signed-in visitors only. */
const Held = dynamic(() => import("@/components/wallet/held-card").then((m) => m.HeldCard), { ssr: false });

/**
 * The end of a card's public page: an invitation to add it, or, once the
 * wallet is known to hold it, the way to its Tracker (QA-34). The page is
 * static and drawn for a visitor first.
 */
export function HoldThisCard({ cardId }: { cardId: string }) {
  const signedIn = useSignedIn();
  const invite = (
    <HoldPanel
      title="Hold this card?"
      text="Add it to your wallet to tick off its credits as you use them and see what is left before each one resets."
    >
      <DashboardButton size="sm" />
    </HoldPanel>
  );
  return signedIn ? <Held cardId={cardId} fallback={invite} /> : invite;
}

export function HoldPanel({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="mt-8 flex flex-col gap-4 rounded-widget border border-line bg-panel px-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <div>
        <h2 className="text-[17px] font-medium tracking-[-0.01em]">{title}</h2>
        <p className="mt-1 max-w-[52ch] text-[14px] leading-relaxed text-muted">{text}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {children}
        <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/compare" />}>
          Compare cards
        </Button>
      </div>
    </section>
  );
}
