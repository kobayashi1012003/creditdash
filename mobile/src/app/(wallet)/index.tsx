import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, useColorScheme, useWindowDimensions, View, type ScrollView } from "react-native";
import { Stack, useRouter } from "expo-router";
import Animated, { FadeIn, useAnimatedRef, useAnimatedStyle, withTiming } from "react-native-reanimated";
import Sortable, { type SortableGridRenderItemInfo } from "react-native-sortables";
import { getCard } from "@/data/cards.seed";
import { cardLabel } from "@/lib/card-label";
import { rankCards } from "@/lib/calculators/engine";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/categories";
import { usd } from "@/lib/format";
import { answerText } from "~/answer";
import { CardFace } from "~/components/card-face";
import { Chips } from "~/components/chips";
import { CATEGORY_ICONS, Icon } from "~/components/icon";
import { Button, Press } from "~/components/press";
import { Page } from "~/components/screen";
import { Split } from "~/components/split";
import { Text } from "~/components/text";
import { setOrder, useValuations, useWallet, type WalletEntry } from "~/store";
import { duration, font, space, useColors, type Colors } from "~/theme";

const inkOf = (c: Colors, category: Category) =>
  c[`cat${category[0].toUpperCase()}${category.slice(1)}Ink` as keyof Colors];

export default function WalletScreen() {
  const wallet = useWallet();
  const valuations = useValuations();
  const router = useRouter();
  const c = useColors();
  const scrollRef = useAnimatedRef<ScrollView>();
  const width = useWindowDimensions().width - space.page * 2;
  const [category, setCategory] = useState<Category | null>(null);

  const ranked = useMemo(
    () => (category ? rankCards(wallet.map((w) => w.card), category, valuations) : null),
    [wallet, category, valuations],
  );
  const winner = ranked?.[0] ?? null;
  const winnerId = winner?.card.id ?? null;

  // VoiceOver stays on the category it tapped, so the answer is said aloud.
  const spoken = winner && category ? `${winner.card.name} ${answerText(winner, category)}` : null;
  useEffect(() => {
    if (spoken) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  // The answer comes to the front for as long as a category is picked. The
  // saved order is untouched, and comes back when it is cleared.
  const shown = useMemo(() => {
    if (!winnerId) return wallet;
    const first = wallet.filter((w) => w.card.id === winnerId);
    return [...first, ...wallet.filter((w) => w.card.id !== winnerId)];
  }, [wallet, winnerId]);

  const ids = useMemo(() => wallet.map((w) => w.card.id), [wallet]);

  const move = useCallback(
    (id: string, by: number) => {
      const from = ids.indexOf(id);
      const to = from + by;
      if (from < 0 || to < 0 || to >= ids.length) return;
      const next = [...ids];
      next.splice(to, 0, ...next.splice(from, 1));
      setOrder(next);
      AccessibilityInfo.announceForAccessibility(`Moved to position ${to + 1} of ${ids.length}`);
    },
    [ids],
  );

  const renderItem = useCallback(
    ({ item }: SortableGridRenderItemInfo<WalletEntry>) => (
      <WalletCard
        entry={item}
        width={width}
        dimmed={winnerId !== null && item.card.id !== winnerId}
        onOpen={() => router.navigate({ pathname: "/card/[id]", params: { id: item.card.id } })}
        onMove={(by) => move(item.card.id, by)}
      />
    ),
    [width, winnerId, router, move],
  );

  const chips = useMemo(
    () =>
      CATEGORIES.map((value) => ({
        value,
        label: CATEGORY_LABELS[value],
        icon: CATEGORY_ICONS[value],
        iconColor: inkOf(c, value),
      })),
    [c],
  );

  // Kept the same between renders: new options redraw the native header.
  const header = useMemo(
    () => ({
      headerRight: () => (
        <Press accessibilityLabel="Add cards" hitSlop={8} onPress={() => router.navigate("/add")} style={styles.plus}>
          <Icon name="plus" size={20} />
        </Press>
      ),
    }),
    [router],
  );

  return (
    <>
      <Stack.Screen options={header} />
      <Page scrollRef={scrollRef}>
        {wallet.length === 0 ? (
          <Empty width={width} onAdd={() => router.navigate("/add")} />
        ) : (
          <>
            <Text variant="name" accessibilityRole="header" style={styles.question}>Use which card?</Text>
            <Chips label="What are you buying?" chips={chips} value={category} onChange={setCategory} />
            <View style={styles.answer}>
              {winner && category ? (
                <Animated.View key={`${winnerId}-${category}`} entering={FadeIn.duration(duration.hover)}>
                  <Text muted>
                    <Text style={{ fontFamily: font.semibold }}>{winner.card.name}</Text> {answerText(winner, category)}
                  </Text>
                </Animated.View>
              ) : (
                <Text muted>{wallet.length > 1 ? "Pick what you are buying. Hold a card to move it." : "Pick what you are buying."}</Text>
              )}
            </View>

            <Sortable.Grid
              columns={1}
              data={shown}
              keyExtractor={(w) => w.card.id}
              renderItem={renderItem}
              rowGap={26}
              // The answer's order is not the saved one, so it cannot be dragged.
              sortEnabled={category === null && wallet.length > 1}
              dragActivationDelay={220}
              activeItemScale={1.03}
              inactiveItemOpacity={0.6}
              overDrag="vertical"
              hapticsEnabled
              scrollableRef={scrollRef}
              onDragEnd={({ data }) => setOrder(data.map((w) => w.card.id))}
            />
          </>
        )}
      </Page>
    </>
  );
}

function WalletCard({
  entry: { card, userCard },
  width,
  dimmed,
  onOpen,
  onMove,
}: {
  entry: WalletEntry;
  width: number;
  dimmed: boolean;
  onOpen: () => void;
  onMove: (by: number) => void;
}) {
  const fade = useAnimatedStyle(() => ({ opacity: withTiming(dimmed ? 0.4 : 1, { duration: duration.hover }) }));
  const fee = card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`;
  return (
    <Sortable.Touchable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${userCard.nickname ? `${userCard.nickname}, ` : ""}${cardLabel(card)}, ${fee}`}
      accessibilityHint="Opens its details"
      // VoiceOver cannot drag, so moving is in its actions menu.
      accessibilityActions={[
        { name: "activate" },
        { name: "up", label: "Move up" },
        { name: "down", label: "Move down" },
      ]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) =>
        actionName === "up" ? onMove(-1) : actionName === "down" ? onMove(1) : onOpen()
      }
      onTap={onOpen}
    >
      <Animated.View style={fade}>
        <CardFace card={card} width={width} />
        <Split
          style={styles.caption}
          main={<Text variant="name">{userCard.nickname ?? card.name}</Text>}
          side={<Text muted>{fee}</Text>}
        />
      </Animated.View>
    </Sortable.Touchable>
  );
}

const PILE = ["csr", "amex-platinum", "amex-gold"];

function Empty({ width, onAdd }: { width: number; onAdd: () => void }) {
  const dark = useColorScheme() === "dark";
  return (
    <View style={styles.empty}>
      <View style={{ height: width / 1.586 + 56 }}>
        {PILE.map((id, i) => {
          const card = getCard(id);
          const w = width * (0.86 + i * 0.07);
          return card ? (
            <View
              key={id}
              accessibilityElementsHidden
              style={[styles.piled, { top: i * 28, left: (width - w) / 2, shadowOpacity: dark ? 0.6 : 0.18 }]}
            >
              <CardFace card={card} width={w} />
            </View>
          ) : null;
        })}
      </View>
      <Text variant="heading">Add the cards you own</Text>
      <Text muted>Pick them from the list. CreditDash never asks for a card number.</Text>
      <Button label="Choose your cards" onPress={onAdd} />
    </View>
  );
}

const styles = StyleSheet.create({
  plus: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  question: { marginBottom: 12 },
  answer: { minHeight: 42, marginTop: 12, marginBottom: 18 },
  caption: { marginTop: 10 },
  empty: { gap: 12 },
  piled: { position: "absolute", shadowColor: "#000", shadowRadius: 12, shadowOffset: { width: 0, height: -2 } },
});
