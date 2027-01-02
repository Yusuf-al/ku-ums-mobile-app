import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { accentFor } from "@/lib/accent";
import { formatCalDate, formatMinutes } from "@/lib/datetime";
import { takesPlace, type ClassOccurrence, type ClassState } from "@/lib/schedule";
import { ClassChangeNote } from "@/components/schedule/ClassChangeNote";
import { TASK_META, type TaskState } from "@/lib/teacher/attendance";
import type { StatusTone } from "@/theme/tokens";

const STATE_META: Record<ClassState, { label: string; tone: StatusTone } | null> = {
  ongoing: { label: "Ongoing", tone: "success" },
  upcoming: { label: "Upcoming", tone: "info" },
  ended: { label: "Ended", tone: "neutral" },
  scheduled: null,
};

interface TeacherClassCardProps {
  item: ClassOccurrence;
  /** Attendance state for today's class. Null hides it (other days). */
  task: TaskState | null;
  enrolled?: number;
  showDate?: boolean;
  /** Opens the attendance screen. Omitted for classes that are not today. */
  onOpen?: () => void;
  /** Opens the screen to cancel or move this class. Omitted when it can no longer change. */
  onChange?: () => void;
}

export function TeacherClassCard({ item, task, enrolled, showDate, onOpen, onChange }: TeacherClassCardProps) {
  const { colors, scheme } = useTheme();
  const accent = accentFor(item.courseCode, scheme);
  const held = takesPlace(item);
  const meta = held ? STATE_META[item.state] : null;
  const taskMeta = task ? TASK_META[task] : null;

  const taken = task === "TAKEN";
  const needsAction = task === "DUE" || task === "NOT_TAKEN" || task === "PENDING";
  const barColor = task === "NOT_TAKEN" ? colors.destructive : !held ? colors.border : taken ? colors.status.success.fg : accent.color;

  return (
    <Card
      onPress={onOpen}
      accessibilityLabel={`${item.title}, ${formatMinutes(item.startMinutes)} to ${formatMinutes(item.endMinutes)}${taskMeta ? `, ${taskMeta.label}` : ""}`}
      style={{ flexDirection: "row", gap: 12 }}
    >
      <View style={{ width: 4, borderRadius: 2, backgroundColor: barColor }} />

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
            {taskMeta && <Badge label={taskMeta.label} tone={taskMeta.tone} dot />}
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

        {enrolled !== undefined && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="people-outline" size={14} color={colors.mutedForeground} />
            <Text variant="caption" muted>
              {enrolled} {enrolled === 1 ? "student" : "students"} enrolled
            </Text>
          </View>
        )}

        {onOpen && task && task !== "UNKNOWN" && (
          <View style={{ marginTop: 4 }}>
            <Button
              size="sm"
              fullWidth
              variant={needsAction ? "primary" : "secondary"}
              icon={taken ? "eye-outline" : "checkmark-done-outline"}
              label={taken ? "View attendance" : task === "NOT_TAKEN" ? "Take attendance now" : "Take attendance"}
              onPress={onOpen}
            />
          </View>
        )}

        {onChange && (
          <View style={{ marginTop: 4 }}>
            <Button
              size="sm"
              variant="ghost"
              icon="swap-horizontal-outline"
              label={item.notice ? "Change or put back" : "Cancel or move class"}
              onPress={onChange}
            />
          </View>
        )}
      </View>
    </Card>
  );
}
