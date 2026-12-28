import { View } from "react-native";
import { useTheme } from "@/theme/ThemeProvider";
import type { StatusTone } from "@/theme/tokens";
import { Text } from "./Text";

interface BadgeProps {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
}

/** Status pill; colours come from the toast palette in globals.css. */
export function Badge({ label, tone = "neutral", dot }: BadgeProps) {
  const { colors, radius } = useTheme();
  const { fg, bg } = colors.status[tone];

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        gap: 5,
        backgroundColor: bg,
        borderRadius: radius.full,
        paddingHorizontal: 9,
        paddingVertical: 3,
      }}
    >
      {dot && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: fg }} />}
      <Text variant="label" color={fg}>
        {label}
      </Text>
    </View>
  );
}
