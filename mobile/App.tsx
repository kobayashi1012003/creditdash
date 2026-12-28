/**
 * Step 1 of docs/ios-app-plan.md: proves the setup, and is thrown away in
 * step 2. The website's own card data and reset rules run on the phone, card
 * art loads, and a notification arrives.
 */
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { CARDS, getCard } from "@/data/cards.seed";
import { creditEnded } from "@/lib/credits";
import { currentWindow, daysUntilReset } from "@/lib/credits/reset";
import { money } from "@/lib/format";

/** Shows a notification even while the app is open. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Copied from app/globals.css for now; step 2 generates them from it. */
const LIGHT = { bg: "#FFFFFF", text: "#0A0A0A", muted: "#6B6B6B", border: "#E8E8E6" };
const DARK = { bg: "#0A0A0A", text: "#FAFAFA", muted: "#A1A1A1", border: "#242424" };

const ART = [
  { id: "amex-gold", image: require("@/public/cards/amex-gold.webp") },
  { id: "amex-platinum", image: require("@/public/cards/amex-platinum.webp") },
  { id: "csr", image: require("@/public/cards/csr.webp") },
];

/** Card opened in November, so anniversary credits have a real cycle. */
const ANNIVERSARY_MONTH = 11;

type Upcoming = { id: string; card: string; name: string; amount: number; days: number; resets: Date };

function upcomingResets(now: Date): Upcoming[] {
  return ART.flatMap(({ id }) => {
    const card = getCard(id);
    if (!card) return [];
    return card.credits
      .filter((credit) => !creditEnded(credit, now))
      .flatMap((credit) => {
        const cycle = {
          period: credit.period,
          resetBasis: credit.resetBasis,
          anniversaryMonth: ANNIVERSARY_MONTH,
          on: now,
        };
        const open = currentWindow(cycle);
        const days = daysUntilReset(cycle);
        if (!open || days === null) return [];
        return [{ id: credit.id, card: card.name, name: credit.name, amount: credit.amount, days, resets: open.end }];
      });
  }).sort((a, b) => a.days - b.days);
}

function inDays(days: number): string {
  return days === 1 ? "in 1 day" : `in ${days} days`;
}

export default function App() {
  const c = useColorScheme() === "dark" ? DARK : LIGHT;
  const [status, setStatus] = useState("Lock your phone after tapping to see it arrive.");
  const [resets] = useState(() => upcomingResets(new Date()));
  const first = resets[0];

  async function sendTest() {
    if (!first) return;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const { granted } = await Notifications.requestPermissionsAsync();
      if (!granted) {
        setStatus("Notifications are off. Turn them on for Expo Go in the iPhone's Settings.");
        return;
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${money(first.amount)} of ${first.name} left`,
          body: `${first.card}. It resets ${inDays(first.days)}.`,
          sound: true,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 10 },
      });
      setStatus("Scheduled. It arrives in 10 seconds.");
    } catch (error) {
      setStatus(`That did not work: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]} edges={["top", "left", "right"]}>
        <StatusBar style="auto" />
        <ScrollView contentContainerStyle={styles.page}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>CreditDash</Text>
          <Text style={[styles.body, { color: c.muted }]}>
            Setup test. {CARDS.length} cards loaded from the website&apos;s catalog.
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
            {ART.map(({ id, image }) => (
              <Image key={id} source={image} style={styles.card} accessibilityLabel={getCard(id)?.name} />
            ))}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            onPress={sendTest}
            style={({ pressed }) => [styles.button, { backgroundColor: c.text, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
          >
            <Text style={[styles.buttonText, { color: c.bg }]}>Send a test in 10 seconds</Text>
          </Pressable>
          <Text style={[styles.body, { color: c.muted }]}>{status}</Text>

          <Text accessibilityRole="header" style={[styles.heading, { color: c.text }]}>Next to reset</Text>
          {resets.map((r) => (
            <View key={r.id} style={[styles.row, { borderColor: c.border }]}>
              <View style={styles.fill}>
                <Text style={[styles.name, { color: c.text }]}>{r.name}</Text>
                <Text style={[styles.body, { color: c.muted }]}>{r.card}</Text>
              </View>
              <View style={styles.right}>
                <Text style={[styles.name, { color: c.text }]}>{money(r.amount)}</Text>
                <Text style={[styles.body, { color: c.muted }]}>
                  {r.resets.toLocaleDateString("en-US", { month: "short", day: "numeric" })}, {inDays(r.days)}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: 20, paddingBottom: 48, gap: 12 },
  title: { fontSize: 34, fontWeight: "700", letterSpacing: -0.8 },
  heading: { fontSize: 22, fontWeight: "600", marginTop: 16, letterSpacing: -0.4 },
  body: { fontSize: 15, lineHeight: 20 },
  name: { fontSize: 17, fontWeight: "500" },
  cards: { gap: 12, paddingVertical: 8 },
  card: { width: 260, height: 164, borderRadius: 12 },
  button: { borderRadius: 10, paddingVertical: 15, alignItems: "center" },
  buttonText: { fontSize: 17, fontWeight: "600" },
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  right: { alignItems: "flex-end" },
});
