import { memo, useCallback, useMemo } from "react";
import { Alert, StyleSheet, View } from "react-native";
import type { CardCredit, UserCard } from "@/data/types";
import { parseMoney } from "@/lib/calculators/parse";
import { creditState, resetPhrase } from "@/lib/credits";
import { longDate, money } from "@/lib/format";
import { Split } from "~/components/split";
import { Text } from "~/components/text";
import { setUsed } from "~/store";
import { useColors } from "~/theme";
import { SlotGrid, type Slot } from "./slot-grid";
import { toUse } from "./totals";

const COLUMNS = { monthly: 6, quarterly: 4, semiannual: 2, annual: 1 } as const;

const PER = { monthly: "a month", quarterly: "a quarter", semiannual: "twice a year", annual: "a year" } as const;

/** How close a reset is before the row says so. */
const SOON_DAYS = 31;

/** One credit: its name, when it resets, and its boxes. Redraws only when its own usage changes. */
export const CreditRow = memo(function CreditRow({
  credit,
  userCard,
  usage,
  today,
  width,
}: {
  credit: CardCredit;
  userCard: UserCard;
  /** This credit's own saved usage, by period key. */
  usage: Record<string, number> | undefined;
  today: Date;
  width: number;
}) {
  const c = useColors();
  const state = useMemo(
    () => creditState(credit, userCard, usage ? { [credit.id]: usage } : {}, today),
    [credit, userCard, usage, today],
  );
  const { open } = toUse(state, credit.amount, today, credit.endsOn);
  const soon = open !== null && open.left > 0 && open.days <= SOON_DAYS;

  const slots = useMemo<Slot[]>(
    () => state.windows.map((w, i) => ({ key: w.key, label: w.label, used: state.used[i], offered: state.offered[i] })),
    [state],
  );

  const onSet = useCallback((key: string, amount: number) => setUsed(credit.id, key, amount), [credit.id]);

  const onHold = useCallback(
    (slot: Slot) => {
      Alert.prompt(
        `${credit.name}, ${slot.label}`,
        `How much of ${money(credit.amount)} have you used?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Save",
            onPress: (text?: string) => {
              // An empty box means none; anything unreadable changes nothing.
              const typed = text?.trim() ? parseMoney(text) : 0;
              if (typed !== null) setUsed(credit.id, slot.key, Math.min(credit.amount, Math.round(typed * 100) / 100));
            },
          },
        ],
        "plain-text",
        slot.used > 0 ? String(slot.used) : "",
        "decimal-pad",
      );
    },
    [credit],
  );

  return (
    <View style={[styles.row, { borderColor: c.border }]}>
      <Split
        // A heading, so VoiceOver can jump from credit to credit past the boxes.
        main={<Text variant="name" accessibilityRole="header">{credit.name}</Text>}
        side={
          <Text muted accessibilityLabel={`${money(state.usedTotal)} of ${money(state.available)} used`}>
            <Text>{money(state.usedTotal)}</Text> of {money(state.available)}
          </Text>
        }
      />
      <Text muted style={styles.when}>
        {soon ? (
          // The countdown says when it resets, so the longer phrase gives way.
          <>
            {money(credit.amount)} {PER[credit.period]}, <Text>{open.days <= 1 ? "last day" : `${open.days} days left`}</Text>
          </>
        ) : (
          `${money(credit.amount)} ${resetPhrase(credit, userCard, today)}`
        )}
        {credit.endsOn && `. Limited time, ends ${longDate(credit.endsOn)}`}
      </Text>
      <SlotGrid
        name={credit.name}
        slots={slots}
        amount={credit.amount}
        columns={COLUMNS[credit.period]}
        current={state.currentIndex}
        width={width}
        onSet={onSet}
        onHold={onHold}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingTop: 18, paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth },
  when: { marginTop: 2, marginBottom: 12 },
});
