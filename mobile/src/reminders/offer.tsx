import { StyleSheet, View } from "react-native";
import { Button } from "~/components/press";
import { Text } from "~/components/text";
import { setReminderSettings, useReminderSettings } from "~/store";
import { radius, useColors } from "~/theme";
import { askPermission } from "./schedule";

/** Offered once, in the page rather than as a pop-up, before iOS asks its own question. */
export function ReminderOffer() {
  const c = useColors();
  if (useReminderSettings().on !== null) return null;
  return (
    <View style={[styles.box, { backgroundColor: c.panel }]}>
      <Text variant="name">Get reminded before credits reset</Text>
      <Text muted>One notification a few days before, and only for money you have not used.</Text>
      <View style={styles.buttons}>
        <Button
          label="Turn on reminders"
          onPress={async () => {
            await askPermission();
            // On even if iOS said no: the settings then say how to allow it.
            setReminderSettings({ on: true });
          }}
        />
        <Button quiet label="Not now" onPress={() => setReminderSettings({ on: false })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6, padding: 16, borderRadius: radius.widget, marginTop: 20 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 8 },
});
