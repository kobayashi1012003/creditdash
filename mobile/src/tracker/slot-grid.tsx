import { memo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  usePanGesture,
  useTapGesture,
} from "react-native-gesture-handler";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";
import { money } from "@/lib/format";
import { Icon } from "~/components/icon";
import { Text } from "~/components/text";
import { duration, easing, font, radius, useColors } from "~/theme";
import { BOX, boxAt, CAPTION, GAP, inRows, ROW_GAP } from "./grid";

/** How long a press takes to become a hold. */
const HOLD_MS = 380;

export type Slot = {
  key: string;
  /** "March", "Jan to Jun". */
  label: string;
  used: number;
  /** False once a limited-time credit has ended. */
  offered: boolean;
};

/**
 * One box per period. Tap to mark it used, slide across to fill or clear
 * several (the first box decides which), hold to enter part of it.
 *
 * One set of gestures covers the whole grid and works out the box from the
 * position, so a slide passes from box to box and twenty credits do not mean
 * two hundred gesture recognisers. A vertical swipe is left to the page.
 */
export const SlotGrid = memo(function SlotGrid({
  name,
  slots,
  amount,
  columns,
  current,
  width,
  onSet,
  onHold,
}: {
  /** The credit's name, for VoiceOver. */
  name: string;
  slots: Slot[];
  amount: number;
  columns: number;
  current: number;
  width: number;
  /** Saves a box's amount. True when that changed anything. */
  onSet: (key: string, amount: number) => boolean;
  onHold: (slot: Slot) => void;
}) {
  const slide = useRef<{ fill: boolean; last: number } | null>(null);

  const at = (x: number, y: number) => boxAt(x, y, { columns, count: slots.length, width });

  function set(index: number, fill: boolean) {
    const slot = slots[index];
    if (!slot?.offered) return;
    if (onSet(slot.key, fill ? amount : 0)) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  const isFull = (index: number) => (slots[index]?.used ?? 0) >= amount;

  const tap = useTapGesture({
    runOnJS: true,
    // Up to where a hold begins, so no press falls between the two.
    maxDuration: HOLD_MS,
    maxDistance: 10,
    onActivate: ({ x, y }) => {
      const i = at(x, y);
      set(i, !isFull(i));
    },
  });

  const hold = useLongPressGesture({
    runOnJS: true,
    minDuration: HOLD_MS,
    maxDistance: 10,
    onActivate: ({ x, y }) => {
      const slot = slots[at(x, y)];
      if (!slot?.offered) return;
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onHold(slot);
    },
  });

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: ({ x, y, translationX, translationY }) => {
      // The box the finger came down on, not the one it has reached.
      const start = at(x - translationX, y - translationY);
      slide.current = { fill: !isFull(start), last: start };
      set(start, slide.current.fill);
    },
    onUpdate: ({ x, y }) => {
      const s = slide.current;
      if (!s) return;
      const i = at(x, y);
      if (i === s.last) return;
      // A fast slide can skip boxes between two events: fill those too.
      const sameRow = Math.floor(i / columns) === Math.floor(s.last / columns);
      const step = i > s.last ? 1 : -1;
      for (let n = sameRow ? s.last + step : i; n !== i + step; n += step) set(n, s.fill);
      s.last = i;
    },
    onFinalize: () => {
      slide.current = null;
    },
  });

  const gesture = useCompetingGestures(tap, hold, pan);

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.grid, { width }]}>
        {inRows(slots, columns).map((row, r) => (
          <View key={row[0].key} style={styles.boxes}>
            {row.map((slot, n) => {
              const i = r * columns + n;
              return (
                <Box
                  key={slot.key}
                  slot={slot}
                  amount={amount}
                  current={i === current}
                  short={columns > 4}
                  name={name}
                  onToggle={() => set(i, !isFull(i))}
                  onHold={() => onHold(slot)}
                />
              );
            })}
          </View>
        ))}
      </View>
    </GestureDetector>
  );
});

function Box({
  slot,
  amount,
  current,
  short,
  name,
  onToggle,
  onHold,
}: {
  slot: Slot;
  amount: number;
  current: boolean;
  short: boolean;
  name: string;
  onToggle: () => void;
  onHold: () => void;
}) {
  const c = useColors();
  const still = useReducedMotion();
  const share = Math.min(1, slot.used / amount);
  const full = share >= 1;
  const state = !slot.offered ? "ended" : full ? "used" : slot.used > 0 ? `${money(slot.used)} of ${money(amount)} used` : "not used";

  return (
    <View
      accessible
      accessibilityRole="checkbox"
      accessibilityLabel={`${name}, ${slot.label}${current ? ", now" : ""}`}
      accessibilityValue={{ text: state }}
      accessibilityState={{ checked: full ? true : share > 0 ? "mixed" : false, disabled: !slot.offered }}
      accessibilityActions={slot.offered ? [{ name: "activate" }, { name: "amount", label: "Enter an amount" }] : []}
      onAccessibilityAction={({ nativeEvent }) => (nativeEvent.actionName === "amount" ? onHold() : onToggle())}
      style={{ flex: 1, opacity: slot.offered ? 1 : 0.4 }}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: full || current ? c.text : c.slot,
            borderWidth: current && !full ? 2 : 1,
            borderStyle: slot.offered ? "solid" : "dashed",
          },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: c.text,
              opacity: full ? 1 : 0.5,
              transformOrigin: "bottom",
              transform: [{ scaleY: share }],
              transitionProperty: ["transform", "opacity"],
              transitionDuration: still ? 0 : duration.menu,
              transitionTimingFunction: cubicBezier(...easing.out),
            },
          ]}
        />
        {full && <Icon name="checkmark" size={16} color={c.bg} />}
      </View>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={[styles.caption, { color: current ? c.text : c.textMuted, fontFamily: current ? font.semibold : font.regular }]}
      >
        {short ? slot.label.slice(0, 3) : slot.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: ROW_GAP },
  boxes: { flexDirection: "row", gap: GAP },
  box: { height: BOX, borderRadius: radius.inner, borderCurve: "continuous", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  caption: { height: CAPTION, fontSize: 12, lineHeight: CAPTION, textAlign: "center" },
});
