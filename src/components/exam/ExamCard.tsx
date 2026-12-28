import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { accentFor } from "@/lib/accent";
import { cleanDisciplineName } from "@/lib/format";
import { formatTimeRange } from "@/lib/datetime";
import { examTypeLabel } from "@/lib/exam";
import type { ExamRoutineItem } from "@/types/exam";

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Ionicons name={icon} size={15} color={colors.mutedForeground} />
      <Text variant="caption" muted>
        {text}
      </Text>
    </View>
  );
}

interface ExamCardProps {
  exam: ExamRoutineItem;
  /** Shown above the details, e.g. "Tomorrow". */
  highlight?: string;
}

/** Same details as the web list: course, discipline, type, time and room. */
export function ExamCard({ exam, highlight }: ExamCardProps) {
  const { scheme } = useTheme();
  const accent = accentFor(exam.course.courseCode, scheme);

  return (
    <Card style={{ gap: 8, borderLeftWidth: 4, borderLeftColor: accent.color }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subheading" numberOfLines={2}>
            {exam.course.courseCode} · {exam.course.title}
          </Text>
          <Text variant="caption" muted>
            {cleanDisciplineName(exam.discipline.name)}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          {!!highlight && <Badge label={highlight} tone="warning" />}
          <Badge label={examTypeLabel(exam.examType)} tone="info" />
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 4 }}>
        <Meta icon="time-outline" text={formatTimeRange(exam.startTime, exam.endTime)} />
        <Meta icon="location-outline" text={`Building ${exam.room.buildingNumber}, Room ${exam.room.roomNumber}`} />
      </View>
    </Card>
  );
}
