import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { useUnsaved } from "~/store";
import { font, radius, space, useColors } from "~/theme";
import { Text } from "./text";

/** One tab's own screens, under a native title that shrinks on scroll. */
export function TabStack({ title }: { title: string }) {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        title,
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerStyle: { backgroundColor: c.bg },
        headerTitleStyle: { fontFamily: font.semibold, color: c.text },
        headerLargeTitleStyle: { fontFamily: font.semibold, color: c.text },
        contentStyle: { backgroundColor: c.bg },
      }}
    />
  );
}

/** A tab's scrolling page. It must be the screen's first view, or the title stops shrinking. */
export function Page({ children }: { children: ReactNode }) {
  const c = useColors();
  const unsaved = useUnsaved();
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
    >
      {unsaved && (
        <View style={[styles.notice, { backgroundColor: c.panel }]}>
          <Text>Your phone would not save the last change. Free up some storage, then try again.</Text>
        </View>
      )}
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space.page, paddingTop: 8, paddingBottom: 40 },
  notice: { padding: 14, borderRadius: radius.widget, marginBottom: 16 },
});
