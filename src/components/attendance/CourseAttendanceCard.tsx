import { View } from "react-native";
import { Badge, Card, ProgressBar, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { getAttendanceLevel, LEVEL_META } from "@/lib/attendance";
import { formatPercent } from "@/lib/format";

export interface CourseAttendanceRow {
  id: string;
  courseCode: string;
  title: string;
  conducted: number;
  present: number;
  absent: number;
  /** null when no classes have been held yet. */
  percentage: number | null;
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text variant="subheading">{value}</Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
  );
}

export function CourseAttendanceCard({ row }: { row: CourseAttendanceRow }) {
  const { colors } = useTheme();
  const hasData = row.percentage !== null && row.conducted > 0;
  const level = hasData ? getAttendanceLevel(row.percentage as number) : null;
  const meta = level ? LEVEL_META[level] : null;
  const color = meta ? colors.status[meta.tone].fg : colors.mutedForeground;

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text variant="subheading" numberOfLines={2}>
            {row.title}
          </Text>
          <Text variant="caption" muted>
            {row.courseCode}
          </Text>
        </View>
        <Text variant="title" color={color}>
          {hasData ? formatPercent(row.percentage) : "-"}
        </Text>
      </View>

      <ProgressBar value={hasData ? (row.percentage as number) : 0} color={color} />

      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Stat label="Conducted" value={row.conducted} />
        <Stat label="Present" value={row.present} />
        <Stat label="Absent" value={row.absent} />
      </View>

      {meta ? <Badge label={meta.label} tone={meta.tone} dot /> : <Badge label="No classes held yet" />}
    </Card>
  );
}
