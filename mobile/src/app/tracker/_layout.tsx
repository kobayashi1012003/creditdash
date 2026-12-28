import { Stack } from "expo-router";
import { TabStack } from "~/components/screen";

export default function TrackerLayout() {
  return (
    <TabStack title="Tracker">
      <Stack.Screen name="index" />
      <Stack.Screen name="reminders" options={{ presentation: "modal", headerLargeTitleEnabled: false, title: "Reminders" }} />
    </TabStack>
  );
}
