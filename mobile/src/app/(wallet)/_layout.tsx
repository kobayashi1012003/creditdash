import { Stack } from "expo-router";
import { TabStack } from "~/components/screen";

/** Both sheets open over the Wallet and close with a swipe down. */
const SHEET = { presentation: "modal", headerLargeTitleEnabled: false } as const;

export default function WalletLayout() {
  return (
    <TabStack title="Wallet">
      <Stack.Screen name="index" />
      <Stack.Screen name="add" options={{ ...SHEET, title: "Add cards" }} />
      <Stack.Screen name="card/[id]" options={{ ...SHEET, title: "" }} />
    </TabStack>
  );
}
