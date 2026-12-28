import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { Category } from "@/lib/categories";
import { useColors } from "~/theme";

export type IconName = Extract<SymbolViewProps["name"], string>;

/** Apple's own symbols. Decorative: whatever holds one says the same in words. */
export function Icon({ name, size = 18, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return <SymbolView accessibilityElementsHidden name={name} size={size} tintColor={color ?? c.text} style={{ width: size, height: size }} />;
}

/** One symbol per spend category, the same everywhere it shows. */
export const CATEGORY_ICONS: Record<Category, IconName> = {
  dining: "fork.knife",
  groceries: "cart.fill",
  flights: "airplane",
  hotels: "bed.double.fill",
  gas: "fuelpump.fill",
  transit: "tram.fill",
  streaming: "play.tv.fill",
  other: "bag.fill",
};
