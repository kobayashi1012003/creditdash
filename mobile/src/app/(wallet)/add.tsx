import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, SectionList, StyleSheet, TextInput, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { CARDS } from "@/data/cards.seed";
import type { Card } from "@/data/types";
import { cardLabel } from "@/lib/card-label";
import { usd } from "@/lib/format";
import { matchCards } from "@/lib/search";
import { CardFace } from "~/components/card-face";
import { Chips } from "~/components/chips";
import { HeaderButton } from "~/components/header-button";
import { Icon } from "~/components/icon";
import { Text } from "~/components/text";
import { addCards, useWallet } from "~/store";
import { font, radius, space, useColors } from "~/theme";

const THUMB = 76;

/** Tab names people say, as on the website. */
const SHORT: Record<string, string> = { "American Express": "Amex", "Bank of America": "BofA" };

/** Every card not already held, by bank, A to Z. Tick several, add them once. */
export default function AddCards() {
  const wallet = useWallet();
  const router = useRouter();
  const c = useColors();
  const [query, setQuery] = useState("");
  const [bank, setBank] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const available = useMemo(() => {
    const held = new Set(wallet.map((w) => w.card.id));
    return CARDS.filter((card) => !held.has(card.id)).sort(
      (a, b) => a.issuer.localeCompare(b.issuer) || a.name.localeCompare(b.name),
    );
  }, [wallet]);

  const banks = useMemo(
    () => [...new Set(available.map((card) => card.issuer))].map((value) => ({ value, label: SHORT[value] ?? value })),
    [available],
  );

  // The tapped bank and the typed letters draw at once; the list follows in
  // its own render, so a tap never waits for the rows it brings in.
  const listed = useDeferredValue(useMemo(() => ({ bank, query }), [bank, query]));

  const pickBank = useCallback((next: string | null) => {
    setBank(next);
    setQuery("");
  }, []);

  const toggle = useCallback((id: string) => {
    void Haptics.selectionAsync();
    setPicked((was) => (was.includes(id) ? was.filter((x) => x !== id) : [...was, id]));
  }, []);

  // Kept the same between renders: new options redraw the native header.
  const header = useMemo(
    () => ({
      // Swiping away would lose what is ticked, so then it takes Cancel.
      gestureEnabled: picked.length === 0,
      headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />,
      headerRight: () => (
        <HeaderButton
          strong
          label={picked.length > 0 ? `Add ${picked.length}` : "Add"}
          disabled={picked.length === 0}
          onPress={() => {
            addCards(picked);
            router.back();
          }}
        />
      ),
    }),
    [picked, router],
  );

  return (
    <View style={[styles.fill, { backgroundColor: c.bg }]}>
      <Stack.Screen options={header} />

      <View style={styles.top}>
        <View style={[styles.search, { backgroundColor: c.panel }]}>
          <Icon name="magnifyingglass" size={17} color={c.textMuted} />
          <TextInput
            value={query}
            onChangeText={(text) => {
              // A search looks at every bank, or a card could seem missing.
              setQuery(text);
              if (text) setBank(null);
            }}
            accessibilityLabel="Search cards"
            placeholder="Search cards"
            placeholderTextColor={c.textMuted}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={[styles.input, { color: c.text }]}
          />
        </View>
        <Chips label="Bank" chips={banks} value={bank} onChange={pickBank} />
      </View>

      <CardList available={available} bank={listed.bank} query={listed.query} picked={picked} onToggle={toggle} />
    </View>
  );
}

const CardList = memo(function CardList({
  available,
  bank,
  query,
  picked,
  onToggle,
}: {
  available: Card[];
  bank: string | null;
  query: string;
  picked: string[];
  onToggle: (id: string) => void;
}) {
  const c = useColors();
  const list = useRef<SectionList<Card>>(null);

  const sections = useMemo(() => {
    const groups = new Map<string, Card[]>();
    for (const card of matchCards(bank ? available.filter((x) => x.issuer === bank) : available, query)) {
      const group = groups.get(card.issuer);
      if (group) group.push(card);
      else groups.set(card.issuer, [card]);
    }
    return [...groups].map(([title, data]) => ({ title, data }));
  }, [available, bank, query]);

  // A new list starts at its top, not wherever the last one was scrolled to.
  useEffect(() => {
    list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  }, [bank, query]);

  return (
    <SectionList
      ref={list}
      sections={sections}
      keyExtractor={(card) => card.id}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.list}
      extraData={picked}
      renderSectionHeader={({ section }) => (
        <Text variant="small" muted accessibilityRole="header" style={[styles.bank, { backgroundColor: c.bg }]}>
          {section.title}
        </Text>
      )}
      renderItem={({ item }) => <CardRow card={item} on={picked.includes(item.id)} onToggle={onToggle} />}
      ListEmptyComponent={
        <Text muted style={styles.none}>
          {available.length === 0
            ? "Every card is already in your wallet."
            : `No cards match "${query.trim()}". Try the bank's name, or part of the card's.`}
        </Text>
      }
    />
  );
});

/** One card. It dims under the finger, as list rows do on an iPhone, rather than shrinking. */
const CardRow = memo(function CardRow({ card, on, onToggle }: { card: Card; on: boolean; onToggle: (id: string) => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={cardLabel(card)}
      onPress={() => onToggle(card.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CardFace card={card} width={THUMB} />
      <View style={styles.fill}>
        <Text variant="name">{card.name}</Text>
        <Text muted>{card.annualFee === 0 ? "No annual fee" : `${usd(card.annualFee)} a year`}</Text>
      </View>
      <Icon name={on ? "checkmark.circle.fill" : "circle"} size={26} color={on ? c.text : c.slot} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: space.page, paddingTop: 8, paddingBottom: 10, gap: 12 },
  search: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: radius.inner },
  input: { flex: 1, minHeight: 44, fontFamily: font.regular, fontSize: 17 },
  list: { paddingHorizontal: space.page, paddingBottom: 40 },
  bank: { paddingTop: 14, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 10 },
  pressed: { opacity: 0.6 },
  none: { paddingTop: 24 },
});
