import { useColorScheme } from "react-native";
import { dark, light, type Colors } from "./tokens.generated";

export { duration, easing, radius, type Colors } from "./tokens.generated";

/** The site's colors for the phone's current appearance. */
export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}

/** iOS picks a weight by family name, so each weight is its own family. */
export const font = {
  regular: "Geist-Regular",
  medium: "Geist-Medium",
  semibold: "Geist-SemiBold",
} as const;

export const FONT_FILES = {
  "Geist-Regular": require("../../assets/fonts/Geist-Regular.ttf"),
  "Geist-Medium": require("../../assets/fonts/Geist-Medium.ttf"),
  "Geist-SemiBold": require("../../assets/fonts/Geist-SemiBold.ttf"),
};

/** The page's side margin, and the gap between a list's items. */
export const space = { page: 20, gap: 12 } as const;
