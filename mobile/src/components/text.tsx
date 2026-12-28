import { StyleSheet, Text as NativeText, type TextProps } from "react-native";
import { font, useColors } from "~/theme";

const styles = StyleSheet.create({
  figure: { fontFamily: font.semibold, fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
  heading: { fontFamily: font.semibold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5 },
  name: { fontFamily: font.medium, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
});

/** Geist in the app's sizes. Grows with the phone's text size setting. */
export function Text({
  variant = "body",
  muted = false,
  style,
  ...rest
}: TextProps & { variant?: keyof typeof styles; muted?: boolean }) {
  const c = useColors();
  return (
    <NativeText
      accessibilityRole={variant === "heading" ? "header" : undefined}
      {...rest}
      style={[styles[variant], { color: muted ? c.textMuted : c.text, fontVariant: ["tabular-nums"] }, style]}
    />
  );
}
