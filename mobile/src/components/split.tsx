import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useBigText } from "~/theme/text-size";

/** A name with its figure at the far side, or under it when the text is large. */
export function Split({ main, side, style }: { main: ReactNode; side?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const big = useBigText();
  return (
    <View style={[big ? styles.stacked : styles.row, style]}>
      <View style={big ? null : styles.main}>{main}</View>
      {side}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  stacked: { gap: 2 },
  main: { flex: 1 },
});
