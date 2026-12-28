import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, IconTile, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { assessmentStatusTone, assessmentTypeLabel } from "@/lib/assessments";
import { formatNumber, titleCase } from "@/lib/format";
import { formatIsoDateTime } from "@/lib/datetime";
import { getSectionLabel, isQuizType } from "@/lib/assessmentRules";
import type { StudentAssessment } from "@/types/assessment";
import type { MyAssessmentMark } from "@/types/course";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const TYPE_ICON: Record<string, IconName> = {
  QUIZ: "help-circle-outline",
  VIVA: "chatbubbles-outline",
  ASSIGNMENT: "document-text-outline",
  PRESENTATION: "easel-outline",
  LAB: "flask-outline",
  MIDTERM: "school-outline",
  FINAL_EXAM: "school-outline",
  CONTINUOUS_ASSESSMENT: "pencil-outline",
  ATTENDANCE: "checkmark-circle-outline",
};

interface AssessmentRowProps {
  assessment: StudentAssessment;
  mark?: MyAssessmentMark;
  onPress?: () => void;
}

export function AssessmentRow({ assessment, mark, onPress }: AssessmentRowProps) {
  const { colors } = useTheme();
  const course = assessment.offeredCourse.course;

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${assessment.name}, ${course.courseCode}`}
      style={{ flexDirection: "row", gap: 12 }}
    >
      <IconTile
        icon={TYPE_ICON[assessment.type] ?? "clipboard-outline"}
        color={colors.accentForeground}
        tint={colors.accent}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
          <Text variant="subheading" numberOfLines={2} style={{ flex: 1 }}>
            {assessment.name}
          </Text>
          <Badge label={titleCase(assessment.status)} tone={assessmentStatusTone(assessment.status)} />
        </View>

        <Text variant="caption" muted numberOfLines={1}>
          {course.courseCode} · {course.title}
        </Text>

        <Text variant="caption" muted>
          {assessmentTypeLabel(assessment.type)} · {getSectionLabel(assessment.type, assessment.section)} · {formatNumber(assessment.maxMarks)} marks
        </Text>

        {isQuizType(assessment.type) && (
          <View style={{ gap: 4 }}>
            {!!assessment.quiz?.startAt && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="calendar-outline" size={14} color={colors.accentForeground} />
                <Text variant="caption" color={colors.accentForeground}>
                  Starts {formatIsoDateTime(assessment.quiz.startAt)}
                </Text>
              </View>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="desktop-outline" size={14} color={colors.mutedForeground} />
              <Text variant="caption" muted>
                Take on web
              </Text>
            </View>
          </View>
        )}

        {mark && (
          <Text variant="bodyStrong" color={colors.status.success.fg}>
            Scored {formatNumber(mark.marksObtained)} / {formatNumber(assessment.maxMarks)}
          </Text>
        )}
      </View>
    </Card>
  );
}
