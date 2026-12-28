import { useWindowDimensions } from "react-native";

/**
 * True at the iPhone's larger text sizes (its Accessibility sizes, and the
 * largest ordinary one), where two things side by side no longer fit.
 */
export function useBigText(): boolean {
  return useWindowDimensions().fontScale > 1.3;
}
