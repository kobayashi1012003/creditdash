import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View, type ScrollView } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import Animated, { FadeIn, useAnimatedRef, useReducedMotion, type AnimatedRef } from "react-native-reanimated";
import { creditState, liveCredits } from "@/lib/credits";
import { arrangeCredits } from "@/lib/tracker-prefs";
import { Icon } from "~/components/icon";
import { Button, Press } from "~/components/press";
import { Page } from "~/components/screen";
import { Text } from "~/components/text";
import { ReminderOffer } from "~/reminders/offer";
import { useCreditUsage, useReminderSettings, useWallet, type WalletEntry } from "~/store";
import { duration, space } from "~/theme";
import { CardCarousel } from "~/tracker/card-carousel";
import { CreditRow } from "~/tracker/credit-row";
import { OpenedDate } from "~/tracker/opened-date";
import { Summary } from "~/tracker/summary";
import { nextReset, toUse } from "~/tracker/totals";
import { useToday } from "~/use-today";

/** The credit a tapped reminder is about. `at` tells one tap from the next. */
type Focus = { card: string; credit: string; at: string };

/** One card at a time: swipe the faces, tick what has been used below. */
export default function TrackerScreen() {
  const wallet = useWallet();
  const router = useRouter();
  const scrollRef = useAnimatedRef<ScrollView>();
  const { card = "", credit = "", at = "" } = useLocalSearchParams<Partial<Focus>>();
  const [chosen, setChosen] = useState<string | null>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const remindersOn = useReminderSettings().on === true;

  // A reminder was tapped: show its card. Set while rendering, so the wrong
  // card is never drawn first.
  if (at && at !== focus?.at) {
    setFocus({ card, credit, at });
    if (wallet.some((w) => w.card.id === card)) setChosen(card);
  }

  const index = Math.max(0, wallet.findIndex((w) => w.card.id === chosen));
  const entry = wallet[index];
  // The faces never wait for the credits under them.
  const shown = useDeferredValue(entry);
  const onIndex = useCallback((i: number) => setChosen(wallet[i]?.card.id ?? null), [wallet]);

  const header = useMemo(
    () => ({
      headerRight: () => (
        <Press
          accessibilityLabel={remindersOn ? "Reminders, on" : "Reminders, off"}
          hitSlop={8}
          onPress={() => router.navigate("/tracker/reminders")}
          style={styles.bell}
        >
          <Icon name={remindersOn ? "bell.fill" : "bell"} size={20} />
        </Press>
      ),
    }),
    [router, remindersOn],
  );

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
    <>
      <Stack.Screen options={header} />
      <Page scrollRef={scrollRef}>
        <CardCarousel wallet={wallet} index={index} jump={focus?.at} onIndex={onIndex} />
        {shown && (
          <CardCredits
            key={shown.card.id}
            entry={shown}
            focus={focus?.card === shown.card.id ? focus : null}
            scrollRef={scrollRef}
          />
        )}
      </Page>
    </>
  );
}

function CardCredits({
  entry: { card, userCard },
  focus,
  scrollRef,
}: {
  entry: WalletEntry;
  focus: Focus | null;
  scrollRef: AnimatedRef<ScrollView>;
}) {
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

  // Bring the credit a reminder was about to the top, once the rows are laid out.
  const still = useReducedMotion();
  const top = useRef(0);
  const rows = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!focus?.credit) return;
    const timer = setTimeout(() => {
      const y = rows.current[focus.credit];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: top.current + y - 8, animated: !still });
    }, 350);
    return () => clearTimeout(timer);
  }, [focus, scrollRef, still]);

  return (
    <Animated.View entering={FadeIn.duration(duration.hover)} onLayout={(e) => (top.current = e.nativeEvent.layout.y)}>
      <Text variant="heading" style={styles.title}>{userCard.nickname ?? card.name}</Text>
      {credits.length === 0 ? (
        <Text muted>This card has no credits to track.</Text>
      ) : (
        <>
          <Summary {...totals} />
          <ReminderOffer />
          {credits.some((x) => x.resetBasis === "anniversary") && <OpenedDate userCard={userCard} today={today} />}
          <Text variant="small" muted style={styles.hint}>
            Tap a box when you have used it. Slide across to fill several. Hold one to enter part of it.
          </Text>
          {credits.map((credit) => (
            <View key={credit.id} onLayout={(e) => (rows.current[credit.id] = e.nativeEvent.layout.y)}>
              <CreditRow credit={credit} userCard={userCard} usage={usage[credit.id]} today={today} width={width} />
            </View>
          ))}
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bell: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  empty: { gap: 12, paddingTop: 8 },
  title: { marginTop: 14, marginBottom: 14 },
  hint: { marginTop: 20, marginBottom: 14 },
});
