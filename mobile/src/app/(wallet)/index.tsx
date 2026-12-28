import { Alert, StyleSheet, useWindowDimensions, View } from "react-native";
import { getCard } from "@/data/cards.seed";
import { cardLabel } from "@/lib/card-label";
import { usd } from "@/lib/format";
import { CardFace } from "~/components/card-face";
import { Button, Press } from "~/components/press";
import { Page } from "~/components/screen";
import { Text } from "~/components/text";
import { addCards, removeCards, useWallet } from "~/store";
import { space } from "~/theme";

/** Three to try until step 3 brings the full list, search and reordering. */
const STARTERS = ["amex-platinum", "amex-gold", "csr"];
const THUMB = 96;

export default function WalletScreen() {
  const wallet = useWallet();
  const width = useWindowDimensions().width - space.page * 2;
  const held = new Set(wallet.map((w) => w.card.id));
  const starters = STARTERS.flatMap((id) => (held.has(id) ? [] : (getCard(id) ?? [])));

  function confirmRemoveAll() {
    Alert.alert("Remove every card?", "Their credit history goes too.", [
      { text: "Keep cards", style: "cancel" },
      { text: "Remove cards", style: "destructive", onPress: () => removeCards(wallet.map((w) => w.card.id)) },
    ]);
  }

  return (
    <Page>
      {wallet.map(({ card, userCard }) => (
        <View key={card.id} style={styles.card}>
          <CardFace card={card} width={width} />
          <View style={styles.caption}>
            <Text variant="name" style={styles.grow}>{userCard.nickname ?? card.name}</Text>
            <Text muted>{card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}</Text>
          </View>
        </View>
      ))}

      {starters.length > 0 && (
        <View style={styles.starters}>
          <Text variant="heading">{wallet.length === 0 ? "Add the cards you own" : "Add another"}</Text>
          {starters.map((card) => (
            <Press
              key={card.id}
              accessibilityLabel={`Add ${cardLabel(card)}`}
              onPress={() => addCards([card.id])}
              style={styles.starter}
            >
              <CardFace card={card} width={THUMB} />
              <Text variant="name" style={styles.grow}>{card.name}</Text>
              <Text muted>Add</Text>
            </Press>
          ))}
        </View>
      )}

      {wallet.length > 0 && <Button quiet label="Remove all cards" onPress={confirmRemoveAll} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 24 },
  caption: { flexDirection: "row", alignItems: "baseline", gap: 12, marginTop: 10 },
  grow: { flex: 1 },
  starters: { gap: 16, marginBottom: 24 },
  starter: { flexDirection: "row", alignItems: "center", gap: 14 },
});
