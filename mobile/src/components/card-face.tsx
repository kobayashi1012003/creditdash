import { memo } from "react";
import { StyleSheet, useColorScheme, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { Card } from "@/data/types";
import { cardLabel } from "@/lib/card-label";
import { font } from "~/theme";
import { CARD_IMAGES, CARD_THUMBS } from "~/theme/card-art.generated";
import { Text } from "./text";

/** ISO/IEC 7810 ID-1, the shape of every card. */
export const CARD_RATIO = 1.586;

/**
 * A card at the width given. Its corner is 4.5% of that width, like a real
 * card's, so a thumbnail and a full-width face are the same shape. A card
 * with no art is drawn from its own colors.
 */
export const CardFace = memo(function CardFace({ card, width }: { card: Card; width: number }) {
  const darkMode = useColorScheme() === "dark";
  const image = (width <= 160 ? CARD_THUMBS : CARD_IMAGES)[card.id];
  const size = { width, height: width / CARD_RATIO, borderRadius: width * 0.045 };
  const { base, shade, foil } = card.faceStyle;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={cardLabel(card)} style={[size, styles.face]}>
      {image ? (
        <Image source={image} contentFit="cover" style={StyleSheet.absoluteFill} />
      ) : (
        <LinearGradient colors={[base, shade, base]} style={[StyleSheet.absoluteFill, { padding: width * 0.07 }]}>
          {width >= 200 && (
            <>
              <Text style={{ color: foil }}>{card.issuer}</Text>
              <Text style={[styles.name, { color: foil }]}>{card.name}</Text>
            </>
          )}
        </LinearGradient>
      )}
      {/* Keeps a dark card from dissolving into a dark page. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: size.borderRadius, borderWidth: StyleSheet.hairlineWidth, borderColor: darkMode ? "#ffffff33" : "#0000001a" },
        ]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  face: { overflow: "hidden", borderCurve: "continuous" },
  name: { fontFamily: font.medium, fontSize: 20, lineHeight: 24, marginTop: "auto" },
});
