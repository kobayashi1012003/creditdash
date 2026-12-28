import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import { creditState, liveCredits } from "@/lib/credits";
import { arrangeCredits } from "@/lib/tracker-prefs";
import { Button } from "~/components/press";
import { Page } from "~/components/screen";
import { Text } from "~/components/text";
import { useCreditUsage, useWallet, type WalletEntry } from "~/store";
import { duration, space } from "~/theme";
import { CardCarousel } from "~/tracker/card-carousel";
import { CreditRow } from "~/tracker/credit-row";
import { OpenedDate } from "~/tracker/opened-date";
import { Summary } from "~/tracker/summary";
import { nextReset, toUse } from "~/tracker/totals";
import { useToday } from "~/use-today";

/** One card at a time: swipe the faces, tick what has been used below. */
export default function TrackerScreen() {
  const wallet = useWallet();
  const router = useRouter();
  const [chosen, setChosen] = useState<string | null>(null);

  const index = Math.max(0, wallet.findIndex((w) => w.card.id === chosen));
  const entry = wallet[index];
  // The faces never wait for the credits under them.
  const shown = useDeferredValue(entry);
  const onIndex = useCallback((i: number) => setChosen(wallet[i]?.card.id ?? null), [wallet]);

  if (!entry) {
    return (
      <Page>
        <View style={styles.empty}>
          <Text variant="heading">Your credits show up here</Text>
          <Text muted>Add a card and tick off each credit as you use it.</Text>
          <Button label="Add a card" onPress={() => router.navigate("/")} />
        </View>
      </Page>
    );
  }

  return (
    <Page>
      <CardCarousel wallet={wallet} index={index} onIndex={onIndex} />
      {shown && <CardCredits key={shown.card.id} entry={shown} />}
    </Page>
  );
}

function CardCredits({ entry: { card, userCard } }: { entry: WalletEntry }) {
  const usage = useCreditUsage();
  const today = useToday();
  const width = useWindowDimensions().width - space.page * 2;

  const credits = useMemo(
    () => arrangeCredits(liveCredits(card.credits, today), userCard.prefs).shown,
    [card, userCard.prefs, today],
  );

  const totals = useMemo(() => {
    const rows = credits.map((credit) => {
      const state = creditState(credit, userCard, usage, today);
      return { name: credit.name, state, use: toUse(state, credit.amount, today, credit.endsOn) };
    });
    const sum = (of: (r: (typeof rows)[number]) => number) => Math.round(rows.reduce((s, r) => s + of(r), 0) * 100) / 100;
    return { used: sum((r) => r.state.usedTotal), available: sum((r) => r.state.available), left: sum((r) => r.use.left), next: nextReset(rows) };
  }, [credits, userCard, usage, today]);

  return (
    <Animated.View entering={FadeIn.duration(duration.hover)}>
      <Text variant="heading" style={styles.title}>{userCard.nickname ?? card.name}</Text>
      {credits.length === 0 ? (
        <Text muted>This card has no credits to track.</Text>
      ) : (
        <>
          <Summary {...totals} />
          {credits.some((x) => x.resetBasis === "anniversary") && <OpenedDate userCard={userCard} today={today} />}
          <Text variant="small" muted style={styles.hint}>
            Tap a box when you have used it. Slide across to fill several. Hold one to enter part of it.
          </Text>
          {credits.map((credit) => (
            <CreditRow key={credit.id} credit={credit} userCard={userCard} usage={usage[credit.id]} today={today} width={width} />
          ))}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  empty: { gap: 12, paddingTop: 8 },
  title: { marginTop: 14, marginBottom: 14 },
  hint: { marginTop: 20, marginBottom: 14 },
});
