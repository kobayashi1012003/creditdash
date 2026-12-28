import { Pressable } from "react-native";
import { font } from "~/theme";
import { Text } from "./text";

/** A worded action in a sheet's native header. */
export function HeaderButton({
  label,
  onPress,
  strong = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  strong?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => ({ paddingHorizontal: 8, paddingVertical: 6, opacity: disabled ? 0.35 : pressed ? 0.5 : 1 })}
    >
      {/* Headers do not grow with text size, on any iPhone app. */}
      <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 17, fontFamily: strong ? font.semibold : font.regular }}>
        {label}
      </Text>
    </Pressable>
  );
}
