import { memo } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { radius, space, useColors } from "~/theme";
import { Icon, type IconName } from "./icon";
import { Press } from "./press";
import { Text } from "./text";

export type Chip<T> = { value: T; label: string; icon?: IconName; iconColor?: string };

/**
 * A row of choices that scrolls to the screen's edges. Tapping the chosen one
 * clears it. Pass the same `chips` and `onChange` each render, so a tap only
 * redraws the two chips that changed.
 */
export function Chips<T extends string>({
  label,
  chips,
  value,
  onChange,
}: {
  label: string;
  chips: Chip<T>[];
  value: T | null;
  onChange: (next: T | null) => void;
}) {
  return (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.scroller}
      contentContainerStyle={styles.row}
    >
      {chips.map((chip) => (
        <ChipButton key={chip.value} chip={chip} on={chip.value === value} onChange={onChange as (next: string | null) => void} />
      ))}
    </ScrollView>
  );
}

const ChipButton = memo(function ChipButton({
  chip,
  on,
  onChange,
}: {
  chip: Chip<string>;
  on: boolean;
  onChange: (next: string | null) => void;
}) {
  const c = useColors();
  return (
    <Press
      accessibilityState={{ selected: on }}
      onPress={() => onChange(on ? null : chip.value)}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[styles.chip, { backgroundColor: on ? c.text : c.surface, borderColor: on ? c.text : c.border }]}
    >
      {chip.icon && <Icon name={chip.icon} size={16} color={on ? c.bg : (chip.iconColor ?? c.textMuted)} />}
      <Text style={{ color: on ? c.bg : c.text }}>{chip.label}</Text>
    </Press>
  );
});

const styles = StyleSheet.create({
  scroller: { marginHorizontal: -space.page, flexGrow: 0 },
  row: { gap: 8, paddingHorizontal: space.page },
  chip: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 40, paddingHorizontal: 14, borderWidth: 1, borderRadius: radius.control },
});
