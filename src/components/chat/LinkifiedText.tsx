import { Linking, Text as RNText } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { linkify } from "@/lib/chat/linkify";

/**
 * Message text with tappable, underlined, highlighted links. Raw URLs are
 * never left unstyled, and only http(s) links are ever opened.
 */
export function LinkifiedText({ text, mine, color }: { text: string; mine: boolean; color: string }) {
  const { colors } = useTheme();

  const linkColor = mine ? "#ffffff" : colors.secondaryForeground;
  const linkBg = mine ? "rgba(255,255,255,0.22)" : colors.secondary;
  const underline = mine ? "rgba(255,255,255,0.8)" : colors.primary;

  return (
    <RNText style={{ color, fontFamily: fonts.body, fontSize: 15, lineHeight: 21 }}>
      {linkify(text).map((part, i) =>
        part.type === "link" ? (
          <RNText
            key={i}
            accessibilityRole="link"
            onPress={() => void Linking.openURL(part.href)}
            style={{
              color: linkColor,
              backgroundColor: linkBg,
              fontFamily: fonts.bodySemibold,
              textDecorationLine: "underline",
              textDecorationColor: underline,
            }}
          >
            {part.value}
          </RNText>
        ) : (
          <RNText key={i}>{part.value}</RNText>
        )
      )}
    </RNText>
  );
}
