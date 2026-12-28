import { useEffect } from "react";
import { StyleSheet, useColorScheme, View } from "react-native";
import { useFonts } from "expo-font";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { DarkTheme, DefaultTheme, SplashScreen, ThemeProvider, type ErrorBoundaryProps } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { Button } from "~/components/press";
import { Text } from "~/components/text";
import { ReminderRunner } from "~/reminders/runner";
import { FONT_FILES, font, useColors } from "~/theme";

void SplashScreen.preventAutoHideAsync();

/** Shown in place of the app if a screen fails, instead of the app closing. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const c = useColors();
  return (
    <View style={[styles.failed, { backgroundColor: c.bg }]}>
      <Text variant="heading">This screen stopped working</Text>
      <Text muted>Your cards and credits are safe on this phone. Try again, or close the app and open it once more.</Text>
      <Button label="Try again" onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const c = useColors();
  const base = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  const [loaded, failed] = useFonts(FONT_FILES);
  // Without the font the app still works in the system one.
  const ready = loaded || failed !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView>
      <ThemeProvider
        value={{ ...base, colors: { ...base.colors, primary: c.text, background: c.bg, card: c.bg, text: c.text, border: c.border } }}
      >
        <ReminderRunner />
        <NativeTabs tintColor={c.text} labelStyle={{ fontFamily: font.medium }}>
          <NativeTabs.Trigger name="(wallet)">
            <NativeTabs.Trigger.Label>Wallet</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: "creditcard", selected: "creditcard.fill" }} />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="tracker">
            <NativeTabs.Trigger.Label>Tracker</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={{ default: "checkmark.circle", selected: "checkmark.circle.fill" }} />
          </NativeTabs.Trigger>
        </NativeTabs>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ failed: { flex: 1, justifyContent: "center", gap: 12, padding: 24 } });
