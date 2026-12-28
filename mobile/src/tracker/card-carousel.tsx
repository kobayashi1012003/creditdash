import { useCallback, useEffect, useMemo } from "react";
import { Pressable, StyleSheet, useWindowDimensions, type ScrollView } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { cardLabel } from "@/lib/card-label";
import { CARD_RATIO, CardFace } from "~/components/card-face";
import type { WalletEntry } from "~/store";
import { space } from "~/theme";

const GAP = 14;

/**
 * The wallet's cards in a row. They follow the finger, and the one nearest
 * the middle is the one shown below, from the moment it gets there.
 */
export function CardCarousel({
  wallet,
  index,
  jump,
  onIndex,
}: {
  wallet: WalletEntry[];
  index: number;
  /** Changes when something other than a swipe chose the card, to bring it to the middle. */
  jump?: string;
  onIndex: (index: number) => void;
}) {
  const screen = useWindowDimensions().width;
  const width = Math.min(300, Math.round(screen * 0.7));
  const step = width + GAP;
  const ref = useAnimatedRef<ScrollView>();
  const x = useSharedValue(index * step);
  const last = wallet.length - 1;
  const still = useReducedMotion();

  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  const settle = useCallback(
    (next: number) => {
      void Haptics.selectionAsync();
      onIndex(next);
    },
    [onIndex],
  );

  useAnimatedReaction(
    () => Math.min(last, Math.max(0, Math.round(x.get() / step))),
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(settle, now);
    },
  );

  // Reordering or removing cards in the Wallet moves the chosen one.
  const order = useMemo(() => wallet.map((w) => w.card.id).join(), [wallet]);
  useEffect(() => {
    ref.current?.scrollTo({ x: index * step, animated: false });
    // Only when the cards themselves change: a swipe already moved it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, step, jump]);

  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      onScroll={onScroll}
      scrollEventThrottle={16}
      snapToInterval={step}
      decelerationRate="fast"
      showsHorizontalScrollIndicator={false}
      style={styles.row}
      contentContainerStyle={{ gap: GAP, paddingHorizontal: (screen - width) / 2, paddingVertical: 8 }}
    >
      {wallet.map((entry, i) => (
        <Pressable
          key={entry.card.id}
          accessibilityRole="button"
          accessibilityLabel={`${entry.userCard.nickname ?? cardLabel(entry.card)}, ${i + 1} of ${wallet.length}`}
          accessibilityState={{ selected: i === index }}
          onPress={() => ref.current?.scrollTo({ x: i * step, animated: !still })}
        >
          <Face entry={entry} width={width} place={i} step={step} x={x} />
        </Pressable>
      ))}
    </Animated.ScrollView>
  );
}

function Face({ entry, width, place, step, x }: { entry: WalletEntry; width: number; place: number; step: number; x: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const away = Math.min(1, Math.abs(x.get() / step - place));
    return { opacity: interpolate(away, [0, 1], [1, 0.45]), transform: [{ scale: interpolate(away, [0, 1], [1, 0.9]) }] };
  });
  return (
    <Animated.View style={[{ width, height: width / CARD_RATIO }, style]}>
      <CardFace card={entry.card} width={width} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ row: { marginHorizontal: -space.page, flexGrow: 0 } });
