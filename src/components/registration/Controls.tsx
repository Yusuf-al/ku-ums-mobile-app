import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatNumber, toNumber } from "@/lib/format";
import type { CourseNotice } from "@/lib/termRegistration";
import type { OfferedCourse } from "@/types/course";

export function ChoiceChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" color={colors.secondaryForeground}>
        {label}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onChange(option)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: radius.full,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.border,
                backgroundColor: selected ? colors.primary : colors.card,
              }}
            >
              <Text variant="label" color={selected ? colors.primaryForeground : colors.foreground}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Compulsory courses are locked on; optional ones toggle. */
export function OfferedCourseRow({
  course,
  selected,
  onToggle,
}: {
  course: OfferedCourse;
  selected: boolean;
  onToggle: () => void;
}) {
  const { colors, radius } = useTheme();
  const locked = course.isCompulsory;
  return (
    <Pressable
      onPress={locked ? undefined : onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: locked }}
      accessibilityLabel={`${course.course.courseCode} ${course.course.title}${locked ? ", compulsory" : ""}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: colors.card,
      }}
    >
      <Ionicons
        name={selected ? "checkbox" : "square-outline"}
        size={24}
        color={selected ? colors.primary : colors.mutedForeground}
        style={{ opacity: locked ? 0.7 : 1 }}
      />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {course.course.courseCode} · {course.course.title}
        </Text>
        <Text variant="caption" muted>
          {formatNumber(toNumber(course.course.credit))} credits
        </Text>
      </View>
      <Badge label={locked ? "Compulsory" : "Optional"} tone={locked ? "info" : "neutral"} />
    </Pressable>
  );
}

export function NoticeCard({ notice }: { notice: CourseNotice }) {
  const { colors } = useTheme();
  const warn = notice.key === "planned";
  return (
    <Card style={{ gap: 6, borderColor: warn ? colors.status.warning.fg : colors.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Ionicons name={warn ? "time-outline" : "lock-closed-outline"} size={18} color={warn ? colors.status.warning.fg : colors.mutedForeground} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {notice.title}
        </Text>
      </View>
      <Text variant="caption" muted>
        {notice.message}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingTop: 4 }}>
        {notice.items.map((item) => (
          <Badge key={item.id} label={item.course.courseCode || item.course.title} tone="neutral" />
        ))}
      </View>
    </Card>
  );
}
