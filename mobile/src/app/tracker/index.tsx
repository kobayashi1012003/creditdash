import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { creditState, liveCredits, resetPhrase } from "@/lib/credits";
import { money } from "@/lib/format";
import { CardFace } from "~/components/card-face";
import { Button } from "~/components/press";
import { Page } from "~/components/screen";
import { Text } from "~/components/text";
import { useCreditUsage, useWallet } from "~/store";
import { useColors } from "~/theme";
import { useToday } from "~/use-today";

/** Every credit and when it resets. Ticking them is step 4. */
export default function TrackerScreen() {
  const wallet = useWallet();
  const usage = useCreditUsage();
  const today = useToday();
  const router = useRouter();
  const c = useColors();

  if (wallet.length === 0) {
    return (
      <Page>
        <View style={styles.empty}>
          <Text variant="heading">Your credits show up here</Text>
          <Text muted>Add a card and its credits are listed with what is left and when each one resets.</Text>
          <Button label="Add a card" onPress={() => router.navigate("/")} />
        </View>
      </Page>
    );
  }

  return (
    <Page>
      {wallet.map(({ card, userCard }) => {
        const credits = liveCredits(card.credits, today);
        return (
          <View key={card.id} style={styles.section}>
            <View style={styles.head}>
              <CardFace card={card} width={64} />
              <Text variant="heading" style={styles.grow}>{userCard.nickname ?? card.name}</Text>
            </View>
            {credits.length === 0 && <Text muted>This card has no credits to track.</Text>}
            {credits.map((credit) => {
              const s = creditState(credit, userCard, usage, today);
              return (
                <View key={credit.id} style={[styles.row, { borderColor: c.border }]}>
                  <View style={styles.grow}>
                    <Text variant="name">{credit.name}</Text>
                    <Text muted>{`${money(credit.amount)} ${resetPhrase(credit, userCard, today)}`}</Text>
                  </View>
                  <View style={styles.right}>
                    <Text variant="name">{money(Math.max(0, s.available - s.usedTotal))}</Text>
                    <Text muted>left</Text>
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  empty: { gap: 12, paddingTop: 8 },
  section: { marginBottom: 28 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
  grow: { flex: 1 },
  row: { flexDirection: "row", gap: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  right: { alignItems: "flex-end" },
});
