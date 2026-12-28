import type { ReactNode } from "react";
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { duration, easing, font, radius, useColors } from "~/theme";
import { Text } from "./text";

const [x1, y1, x2, y2] = easing.out;
const press = { duration: duration.press, easing: Easing.bezier(x1, y1, x2, y2) };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Anything pressable: it gives slightly under the finger, off the JS thread. */
export function Press({
  style,
  onPress,
  children,
  ...rest
}: Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const scale = useSharedValue(1);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={() => scale.set(withTiming(0.97, press))}
      onPressOut={() => scale.set(withTiming(1, press))}
      onPress={(e) => {
        void Haptics.selectionAsync();
        onPress?.(e);
      }}
      style={[style, pressed]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Button({
  label,
  onPress,
  quiet = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  quiet?: boolean;
  danger?: boolean;
}) {
  const c = useColors();
  return (
    <Press onPress={onPress} style={[styles.button, quiet ? null : { backgroundColor: c.text }]}>
      <Text style={[styles.label, { color: danger ? c.danger : quiet ? c.textMuted : c.bg }]}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 20, paddingVertical: 12, borderRadius: radius.inner, alignItems: "center", justifyContent: "center" },
  label: { fontFamily: font.medium, fontSize: 16, textAlign: "center" },
});
