import type { ReactNode } from "react";
import { Alert, StyleSheet, useWindowDimensions, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { getCard } from "@/data/cards.seed";
import { PROGRAM_LABELS, rateText } from "@/data/programs";
import type { Card, CardCredit, ChosenRate, EarnRate, RotatingRate, UserCard } from "@/data/types";
import { picksFor, quarterKey } from "@/lib/calculators/engine";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/categories";
import { annualValue, cardAnnualCreditValue, liveCredits, resetPhrase } from "@/lib/credits";
import { longDate, money, pts, usd } from "@/lib/format";
import { CardFace } from "~/components/card-face";
import { HeaderButton } from "~/components/header-button";
import { Button } from "~/components/press";
import { Page } from "~/components/screen";
import { Split } from "~/components/split";
import { Text } from "~/components/text";
import { removeCards, useWallet } from "~/store";
import { space, useColors } from "~/theme";
import { useToday } from "~/use-today";

const place = (c: Category | undefined) => (c ? CATEGORIES.indexOf(c) : CATEGORIES.length);
const sentence = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}.`;
const cents = (n: number) => money(Math.round(n * 100) / 100);

/** Everything about one card, in the website's order and words. */
export default function CardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useWallet().find((w) => w.card.id === id);
  const card = entry?.card ?? getCard(id);
  const router = useRouter();
  const today = useToday();
  const width = useWindowDimensions().width - space.page * 2;

  const done = <Stack.Screen options={{ headerRight: () => <HeaderButton strong label="Done" onPress={() => router.back()} /> }} />;

  if (!card) {
    return (
      <>
        {done}
        <Page><Text>This card is not in CreditDash.</Text></Page>
      </>
    );
  }

  const name = entry?.userCard.nickname ?? card.name;
  const credits = [...liveCredits(card.credits, today)].sort((a, b) => place(a.category) - place(b.category));
  const rates = [...card.earnRates].sort((a, b) => place(a.category) - place(b.category));
  const total = cardAnnualCreditValue(card, today);
  const perks = card.perks ?? [];

  function confirmRemove() {
    Alert.alert(`Remove ${name}?`, "Credits you have ticked off on this card are deleted too.", [
      { text: "Keep it", style: "cancel" },
      {
        text: "Remove card",
        style: "destructive",
        onPress: () => {
          router.back();
          removeCards([id]);
        },
      },
    ]);
  }

  return (
    <>
      {done}
      <Page>
        <CardFace card={card} width={width} />
        <Text variant="heading" style={styles.title}>{name}</Text>
        <Text muted>{entry?.userCard.nickname ? `${card.issuer}, ${card.name}` : card.issuer}</Text>

        <View style={styles.facts}>
          <Fact label="Annual fee" value={feeText(card)} />
          <Fact label="Earns" value={PROGRAM_LABELS[card.program]} />
          <Fact label="Abroad" value={abroadText(card.foreignTransactionFee)} />
        </View>

        <Section title="How it earns">
          {rates.map((rate) => <Rate key={rate.category} card={card} rate={rate} />)}
          {card.chosenRates?.map((rate) => <Chosen key={rate.id} card={card} rate={rate} />)}
          {card.rotatingRates?.map((rate) => <Rotating key={rate.id} card={card} rate={rate} today={today} />)}
          {card.anniversaryBonus && (
            <Row>
              <Text muted>
                Plus {pts(card.anniversaryBonus.points)} {card.anniversaryBonus.unit} every card anniversary, posted automatically.
              </Text>
            </Row>
          )}
        </Section>

        <Section title="Credits" aside={total > 0 ? `${cents(total)} a year` : undefined}>
          {credits.length === 0 && <Row><Text muted>This card has no credits to track.</Text></Row>}
          {credits.map((credit) => <Credit key={credit.id} credit={credit} userCard={entry?.userCard} today={today} />)}
        </Section>

        {(perks.length > 0 || card.loungeAccess) && (
          <Section title="Perks">
            {perks.map((perk) => (
              <Row key={perk.id}>
                <Text variant="name">{perk.name}</Text>
                {perk.notes && <Text muted>{perk.notes}</Text>}
              </Row>
            ))}
            {card.loungeAccess && !perks.some((p) => p.kind === "lounge") && (
              <Row><Text variant="name">{card.loungeAccess}</Text></Row>
            )}
          </Section>
        )}

        {card.finePrint && card.finePrint.length > 0 && (
          <Section title="Worth knowing">
            {card.finePrint.map((line) => <Row key={line}><Text muted>{line}</Text></Row>)}
          </Section>
        )}

        <Text variant="small" muted style={styles.checked}>
          Last checked {longDate(card.lastVerified)}. Benefits change often, so confirm anything that matters with {card.issuer}.
        </Text>
        {entry && total > 0 && (
          <Button
            label="Track its credits"
            onPress={() => {
              router.back();
              router.navigate({ pathname: "/tracker", params: { card: id, credit: "", at: String(Date.now()) } });
            }}
          />
        )}
        <Button
          quiet
          label={`Open ${card.issuer}'s page`}
          onPress={() => void WebBrowser.openBrowserAsync(card.sourceUrl ?? card.issuerUrl)}
        />
        {entry && <Button quiet danger label="Remove card" onPress={confirmRemove} />}
      </Page>
    </>
  );
}

function feeText(card: Card): string {
  if (card.annualFee === 0) return "None";
  if (card.firstYearFee === undefined) return usd(card.annualFee);
  return `${card.firstYearFee === 0 ? "None" : usd(card.firstYearFee)} the first year, then ${usd(card.annualFee)}`;
}

function abroadText(fee: number | null): string {
  if (fee === null) return "Fee not stated";
  return fee === 0 ? "No foreign fee" : `${fee}% fee`;
}

function capText(rate: Pick<EarnRate, "cap" | "capPeriod" | "capGroup">): string {
  if (rate.cap === null) return "";
  return `Up to ${usd(rate.cap)} ${rate.capPeriod === "quarter" ? "a quarter" : "a year"}${rate.capGroup ? " in combined purchases" : ""}.`;
}

function Rate({ card, rate }: { card: Card; rate: EarnRate }) {
  const { boost } = rate;
  const best = boost ? Math.max(rate.multiplier, boost.multiplier) : rate.multiplier;
  const notes = rate.notes ? `${rate.notes}.` : "";
  const detail = boost
    ? [sentence(boost.where), notes, `${rateText(card.program, rate.multiplier)} elsewhere.`]
    : notes
      ? // Older notes already state a yearly cap in words.
        [notes, rate.capPeriod === "quarter" || rate.capGroup ? capText(rate) : ""]
      : [capText(rate) || "No cap."];
  return <Earn figure={rateText(card.program, best)} label={CATEGORY_LABELS[rate.category]} detail={detail} />;
}

function Chosen({ card, rate }: { card: Card; rate: ChosenRate }) {
  const names = (ids: string[]) => ids.map((x) => rate.options.find((o) => o.id === x)?.label ?? x).join(", ");
  const picked = picksFor(card, rate);
  return (
    <Earn
      figure={rateText(card.program, rate.multiplier)}
      label={rate.label}
      detail={[
        capText(rate),
        rate.notes ? `${rate.notes}.` : "",
        `Choose from ${rate.options.map((o) => o.label).join(", ")}.`,
        picked.length > 0 ? `Counted here as ${names(picked)}.` : "Nothing chosen, so it earns its base rate here.",
      ]}
    />
  );
}

function Rotating({ card, rate, today }: { card: Card; rate: RotatingRate; today: Date }) {
  const now = rate.quarters[quarterKey(today)];
  return (
    <Earn
      figure={rateText(card.program, rate.multiplier)}
      label={now ? now.label : "Changes each quarter"}
      detail={[
        now ? "This quarter." : "This quarter's categories are not in CreditDash yet.",
        capText({ ...rate, capGroup: undefined }),
        rate.activate ? `Activate with ${card.issuer} each quarter before it counts.` : "",
        rate.notes ? `${rate.notes}.` : "",
      ]}
    />
  );
}

function Earn({ figure, label, detail }: { figure: string; label: string; detail: string[] }) {
  return (
    <Row>
      <View style={styles.earn}>
        <Text variant="figure">{figure}</Text>
        <Text variant="name" style={styles.grow}>{label}</Text>
      </View>
      <Text muted>{detail.filter(Boolean).join(" ")}</Text>
    </Row>
  );
}

function Credit({ credit, userCard, today }: { credit: CardCredit; userCard?: UserCard; today: Date }) {
  const conditions = [
    credit.endsOn && `Limited time, ends ${longDate(credit.endsOn)}.`,
    credit.enroll && "Enroll first.",
    credit.spendToUnlock && `After ${usd(credit.spendToUnlock)} of spend in a year.`,
  ].filter(Boolean);
  return (
    <Row>
      <Split
        main={<Text variant="name">{credit.name}</Text>}
        side={<Text variant="name">{cents(annualValue(credit, userCard, today))}</Text>}
      />
      {conditions.length > 0 && <Text>{conditions.join(" ")}</Text>}
      <Text muted>
        {userCard || credit.resetBasis === "calendar"
          ? `${money(credit.amount)} ${resetPhrase(credit, userCard ?? { anniversaryMonth: 1 }, today)}`
          : `${money(credit.amount)}, resets from your card anniversary`}
      </Text>
      {credit.appliesTo && (
        <Text muted>
          Counts at {credit.appliesTo.map((a) => (a.note ? `${a.name} (${a.note})` : a.name)).join(", ")}.
        </Text>
      )}
      {credit.notes && <Text muted>{credit.notes}</Text>}
    </Row>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Split main={<Text variant="heading">{title}</Text>} side={aside && <Text muted>{aside}</Text>} />
      {children}
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[styles.row, { borderColor: c.border }]}>{children}</View>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible>
      <Split main={<Text muted>{label}</Text>} side={<Text style={styles.value}>{value}</Text>} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 18 },
  facts: { marginTop: 16, gap: 8 },
  value: { flexShrink: 1 },
  section: { marginTop: 32 },
  row: { gap: 4, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  earn: { flexDirection: "row", alignItems: "baseline", gap: 10 },
  grow: { flex: 1 },
  checked: { marginTop: 24, marginBottom: 12 },
});
