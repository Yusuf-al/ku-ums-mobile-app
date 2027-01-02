import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, ProgressBar, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatCalDate, formatMinutes } from "@/lib/datetime";
import { takesPlace, type ClassOccurrence, type ClassState } from "@/lib/schedule";
import { ClassChangeNote } from "@/components/schedule/ClassChangeNote";
import { accentFor } from "@/lib/accent";
import { getAttendanceLevel, LEVEL_META, sessionStatusLabel, sessionStatusTone } from "@/lib/attendance";
import { formatPercent } from "@/lib/format";
import type { StatusTone } from "@/theme/tokens";

const STATE_META: Record<ClassState, { label: string; tone: StatusTone } | null> = {
  ongoing: { label: "Ongoing", tone: "success" },
  upcoming: { label: "Upcoming", tone: "info" },
  ended: { label: "Ended", tone: "neutral" },
  scheduled: null,
};

export interface CourseAttendanceSummary {
  percentage: number | null;
  conducted: number;
}

interface ClassCardProps {
  item: ClassOccurrence;
  /** Show the calendar date (for lists that span several days). */
  showDate?: boolean;
  /** PRESENT / ABSENT / NOT_MARKED for this class on this date; null or undefined hides it. */
  sessionStatus?: string | null;
  /** The course's overall attendance, shown as a pill and progress bar. */
  courseAttendance?: CourseAttendanceSummary | null;
  onPress?: () => void;
}

export function ClassCard({ item, showDate, sessionStatus, courseAttendance, onPress }: ClassCardProps) {
  const { colors, scheme } = useTheme();
  const accent = accentFor(item.courseCode, scheme);
  const held = takesPlace(item);
  const meta = held ? STATE_META[item.state] : null;

  const hasCourseData = !!courseAttendance && courseAttendance.percentage !== null && courseAttendance.conducted > 0;
  const level = hasCourseData ? LEVEL_META[getAttendanceLevel(courseAttendance!.percentage as number)] : null;
  const levelColor = level ? colors.status[level.tone].fg : colors.mutedForeground;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${item.title}, ${formatMinutes(item.startMinutes)} to ${formatMinutes(item.endMinutes)}`}
      style={{ flexDirection: "row", gap: 12, opacity: held && item.state === "ended" ? 0.8 : 1 }}
    >
      <View style={{ width: 4, borderRadius: 2, backgroundColor: !held || item.state === "ended" ? colors.border : accent.color }} />

      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text variant="subheading" numberOfLines={2}>
              {item.title}
            </Text>
            <Text variant="caption" muted>
              {item.courseCode}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            {meta && <Badge label={meta.label} tone={meta.tone} />}
            {!!sessionStatus && <Badge label={sessionStatusLabel(sessionStatus)} tone={sessionStatusTone(sessionStatus)} />}
          </View>
        </View>

        <ClassChangeNote item={item} />

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Ionicons name="time-outline" size={14} color={colors.mutedForeground} />
          <Text variant="caption" muted style={held ? undefined : { textDecorationLine: "line-through" }}>
            {showDate ? `${formatCalDate(item.date)} · ` : ""}
            {formatMinutes(item.startMinutes)} - {formatMinutes(item.endMinutes)}
          </Text>
        </View>

        {held && !!item.room && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="location-outline" size={14} color={colors.mutedForeground} />
            <Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>
              {item.room}
            </Text>
          </View>
        )}

        {item.instructors.length > 0 && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="person-outline" size={14} color={colors.mutedForeground} />
            <Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>
              {item.instructors.join(", ")}
            </Text>
          </View>
        )}

        {held && courseAttendance && (
          <View style={{ gap: 6, marginTop: 2 }}>
            {level ? (
              <Badge label={`${formatPercent(courseAttendance.percentage)} · ${level.label}`} tone={level.tone} />
            ) : (
              <Badge label="No classes yet" />
            )}
            <ProgressBar value={hasCourseData ? (courseAttendance.percentage as number) : 0} color={levelColor} height={7} />
          </View>
        )}
      </View>
    </Card>
  );
}
