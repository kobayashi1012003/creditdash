import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AccessibilityInfo, AppState, Linking, StyleSheet, Switch, useColorScheme, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { reminderText } from "@/lib/credits/reminders";
import { CardFace } from "~/components/card-face";
import { HeaderButton } from "~/components/header-button";
import { Button } from "~/components/press";
import { Page } from "~/components/screen";
import { Text } from "~/components/text";
import { remindersFor } from "~/reminders/plan";
import { askPermission, isAllowed, sendTest } from "~/reminders/schedule";
import { setReminderSettings, useCreditUsage, useReminderSettings, useWallet } from "~/store";
import { radius, useColors } from "~/theme";
import { useToday } from "~/use-today";

const SHOWN = 5;

export default function RemindersScreen() {
  const wallet = useWallet();
  const usage = useCreditUsage();
  const settings = useReminderSettings();
  const today = useToday();
  const router = useRouter();
  const c = useColors();
  const dark = useColorScheme() === "dark";
  const allowed = useAllowed();
  const [test, setTest] = useState<string | null>(null);

  function say(message: string) {
    setTest(message);
    AccessibilityInfo.announceForAccessibility(message);
  }

  const on = settings.on === true;
  const planned = useMemo(
    () => (on ? remindersFor(wallet, usage, settings, new Date()) : []),
    // `today` so the list moves on when the date does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [on, wallet, usage, settings, today],
  );

  const time = new Date(today);
  time.setHours(settings.hour, settings.minute, 0, 0);

  const header = useMemo(
    () => ({ headerRight: () => <HeaderButton strong label="Done" onPress={() => router.back()} /> }),
    [router],
  );

  return (
    <>
      <Stack.Screen options={header} />
      <Page>
        <Row label="Remind me before credits reset">
          <Switch
            accessibilityLabel="Remind me before credits reset"
            value={on}
            trackColor={{ true: c.mintInk }}
            onValueChange={async (next) => {
              if (next) await askPermission();
              setReminderSettings({ on: next });
            }}
          />
        </Row>

        {on && allowed === false && (
          <View style={[styles.blocked, { backgroundColor: c.panel }]}>
            <Text>Notifications are off for this app on your iPhone, so nothing can arrive.</Text>
            <Button label="Open iPhone Settings" onPress={() => void Linking.openSettings()} />
          </View>
        )}

        {on && (
          <>
            <Row label="Time of day">
              <DateTimePicker
                value={time}
                mode="time"
                display="compact"
                themeVariant={dark ? "dark" : "light"}
                accentColor={c.text}
                accessibilityLabel="Time of day"
                onValueChange={(_, date) => setReminderSettings({ hour: date.getHours(), minute: date.getMinutes() })}
              />
            </Row>
            <Text muted style={styles.rules}>
              Monthly credits get 3 days&apos; notice and quarterly ones a week. Longer ones get a month&apos;s notice, then a
              week&apos;s. Only money you have not used counts, and credits due on the same day share one reminder.
            </Text>

            <Text variant="heading" style={styles.heading}>Cards</Text>
            {wallet.map(({ card, userCard }) => {
              const name = userCard.nickname ?? card.name;
              return (
                <Row key={card.id} label={name} before={<CardFace card={card} width={48} />}>
                  <Switch
                    accessibilityLabel={`Reminders for ${name}`}
                    value={!settings.muted.includes(card.id)}
                    trackColor={{ true: c.mintInk }}
                    onValueChange={(next) =>
                      setReminderSettings({
                        muted: next ? settings.muted.filter((id) => id !== card.id) : [...settings.muted, card.id],
                      })
                    }
                  />
                </Row>
              );
            })}

            <Text variant="heading" style={styles.heading}>Coming up</Text>
            {planned.length === 0 && <Text muted>Nothing to remind you about. Every credit is used, or these cards have none.</Text>}
            {planned.slice(0, SHOWN).map((r) => {
              const { title, body } = reminderText(r);
              return (
                <View key={r.at.getTime()} accessible style={[styles.next, { borderColor: c.border }]}>
                  <Text variant="small" muted>
                    {r.at.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                  </Text>
                  <Text variant="name">{title}</Text>
                  <Text muted>{body}</Text>
                </View>
              );
            })}

            <View style={styles.test}>
              <Button
                quiet
                label="Send a test in 10 seconds"
                onPress={async () => {
                  try {
                    if (!(await askPermission())) return say("Notifications are off for this app on your iPhone.");
                    await sendTest(planned[0]);
                    say("Lock your phone to see it arrive.");
                  } catch {
                    say("The test could not be sent. Try again.");
                  }
                }}
              />
              {test && <Text muted style={styles.center}>{test}</Text>}
            </View>
          </>
        )}
      </Page>
    </>
  );
}

/** Whether iOS lets the app notify, checked again on return from the iPhone's Settings. Null until known. */
function useAllowed(): boolean | null {
  const { on } = useReminderSettings();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => void isAllowed().then(setAllowed, () => setAllowed(null));
    check();
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, [on]);
  return allowed;
}

function Row({ label, before, children }: { label: string; before?: ReactNode; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.row, { borderColor: c.border }]}>
      {before}
      <Text variant="name" style={styles.grow}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  grow: { flex: 1 },
  blocked: { gap: 12, padding: 16, borderRadius: radius.widget, marginTop: 12 },
  rules: { marginTop: 12 },
  heading: { marginTop: 32, marginBottom: 4 },
  next: { gap: 2, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  test: { marginTop: 16, gap: 4 },
  center: { textAlign: "center" },
});
