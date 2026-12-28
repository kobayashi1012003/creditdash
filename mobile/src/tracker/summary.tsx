import { StyleSheet, View } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";
import { money, usd } from "@/lib/format";
import { Text } from "~/components/text";
import { duration, easing, radius, useColors } from "~/theme";
import { useBigText } from "~/theme/text-size";
import { inDays, type NextReset } from "./totals";

/** One card's year: used, what can still be used, and what resets next. */
export function Summary({ used, available, left, next }: { used: number; available: number; left: number; next: NextReset | null }) {
  const c = useColors();
  const still = useReducedMotion();
  const big = useBigText();
  const names = next ? (next.names.length > 2 ? `${next.names.length} credits` : next.names.join(" and ")) : "";
  return (
    <View style={styles.box}>
      <View style={big ? styles.stacked : styles.figures}>
        <View accessible style={big ? null : styles.figure}>
          <Text variant="figure">{money(used)}</Text>
          <Text muted>used of {usd(Math.round(available))}</Text>
        </View>
        <View accessible style={big ? null : styles.figure}>
          <Text variant="figure">{money(left)}</Text>
          <Text muted>left to use</Text>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: c.border }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor: c.text,
              transformOrigin: "left",
              transform: [{ scaleX: available > 0 ? Math.min(1, used / available) : 0 }],
              transitionProperty: "transform",
              transitionDuration: still ? 0 : duration.panel,
              transitionTimingFunction: cubicBezier(...easing.out),
            },
          ]}
        />
      </View>
      <Text muted>
        {next ? (
          <>
            <Text>{money(next.left)} resets {inDays(next.days)}</Text>: {names}
          </>
        ) : (
          "Everything open right now is used."
        )}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  figures: { flexDirection: "row", gap: 16 },
  stacked: { gap: 12 },
  figure: { flex: 1 },
  track: { height: 6, borderRadius: radius.pill, overflow: "hidden" },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill },
});
