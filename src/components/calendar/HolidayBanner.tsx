import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "@/components/ui";
import { useAcademicCalendar } from "@/hooks/calendar";
import { dateKey, type CalDate } from "@/lib/datetime";
import { useTheme } from "@/theme/ThemeProvider";

/** Above the classes of a holiday. Nothing on other days. */
export function HolidayBanner({ date }: { date: CalDate }) {
  const { colors, radius } = useTheme();
  const calendar = useAcademicCalendar();
  const key = dateKey(date);
  const holiday = calendar.data?.days.find((day) => day.type === "HOLIDAY" && day.date === key);
  if (!holiday) return null;

  const { fg, bg } = colors.status.error;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: bg }}>
      <Ionicons name="sunny-outline" size={18} color={fg} />
      <Text variant="bodyStrong" color={fg} style={{ flex: 1 }}>
        Holiday{holiday.title ? `: ${holiday.title}` : ""}
      </Text>
    </View>
  );
}
