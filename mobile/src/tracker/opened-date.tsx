import { useState } from "react";
import { StyleSheet, useColorScheme, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import type { UserCard } from "@/data/types";
import { localDate, parseLocalDate } from "@/lib/credits/autofill";
import { OPENED_EARLIEST } from "@/lib/opened-date";
import { HeaderButton } from "~/components/header-button";
import { Text } from "~/components/text";
import { setOpened } from "~/store";
import { radius, useColors } from "~/theme";

/**
 * The day the card was opened. Shown only for a card with credits that reset
 * on its anniversary, since nothing else uses it.
 */
export function OpenedDate({ userCard, today }: { userCard: UserCard; today: Date }) {
  const c = useColors();
  const dark = useColorScheme() === "dark";
  const known = userCard.anniversaryDay !== undefined;
  const [asking, setAsking] = useState(false);
  const value = (known && parseLocalDate(userCard.openedOn)) || today;

  return (
    <View style={[styles.box, { backgroundColor: c.panel }]}>
      <View style={styles.words}>
        <Text variant="name">Card opened</Text>
        <Text variant="small" muted>
          {known ? "Some credits reset on this day each year." : "Some credits reset on this day. Set it to get their dates right."}
        </Text>
      </View>
      {known || asking ? (
        <DateTimePicker
          value={value}
          mode="date"
          display="compact"
          minimumDate={parseLocalDate(OPENED_EARLIEST) ?? undefined}
          maximumDate={today}
          themeVariant={dark ? "dark" : "light"}
          accentColor={c.text}
          accessibilityLabel="Date the card was opened"
          onValueChange={(_, date) => setOpened(userCard.cardId, localDate(date))}
        />
      ) : (
        <HeaderButton strong label="Set date" onPress={() => setAsking(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.widget, marginTop: 20 },
  words: { flex: 1, gap: 2 },
});
