import { useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { formatNumber } from "@/lib/format";
import { gradeTone } from "@/lib/results";
import { getAssessmentTypeLabel, getSectionLabel } from "@/lib/assessmentRules";
import { RESULT_WEIGHTS, type CourseResult } from "@/types/result";

function MarkLine({
  label,
  detail,
  value,
  max,
  strong,
}: {
  label: string;
  detail?: string;
  value: number | null;
  max?: number;
  strong?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant={strong ? "bodyStrong" : "body"}>{label}</Text>
        {!!detail && (
          <Text variant="caption" muted>
            {detail}
          </Text>
        )}
      </View>
      <Text variant={strong ? "bodyStrong" : "body"}>
        {value === null ? "-" : formatNumber(value)}
        {max !== undefined && (
          <Text variant="caption" muted>
            {" "}
            / {formatNumber(max)}
          </Text>
        )}
      </Text>
    </View>
  );
}

/** One course of a published term, with the same breakdown the web table expands to. */
export function CourseResultCard({ course }: { course: CourseResult }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <Card style={{ gap: 12 }}>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${course.title}, grade ${course.letterGrade ?? "not available"}. ${open ? "Hide" : "Show"} marks`}
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <View style={{ flex: 1 }}>
          <Text variant="subheading" numberOfLines={2}>
            {course.title}
          </Text>
          <Text variant="caption" muted>
            {course.courseCode} · {formatNumber(course.credits)} credits
          </Text>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Badge label={course.letterGrade ?? "-"} tone={gradeTone(course.letterGrade)} />
          <Text variant="bodyStrong">{course.gradePoint === null ? "-" : course.gradePoint.toFixed(2)}</Text>
        </View>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
      </Pressable>

      {open && (
        <View style={{ gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
          {course.assessments.length === 0 && course.finalExamMarks === null ? (
            <Text variant="caption" muted>
              No assessment breakdown available.
            </Text>
          ) : (
            <>
              {course.assessments.map((item) => (
                <View key={item.id} style={{ gap: 2 }}>
                  <MarkLine
                    label={item.name}
                    detail={`${getAssessmentTypeLabel(item.type)} · ${getSectionLabel(item.type, item.section)}`}
                    value={item.marksObtained}
                    max={item.maxMarks}
                  />
                  {!!item.remarks && (
                    <Text variant="caption" muted>
                      {item.remarks}
                    </Text>
                  )}
                </View>
              ))}
              <View style={{ height: 1, backgroundColor: colors.border }} />
              <MarkLine label="Attendance" value={course.attendanceMarks} max={RESULT_WEIGHTS.ATTENDANCE} />
              <MarkLine label="Final exam" value={course.finalExamMarks} max={RESULT_WEIGHTS.FINAL_EXAM} />
              <MarkLine label="Total marks" value={course.totalMarks} strong />
            </>
          )}
        </View>
      )}
    </Card>
  );
}
