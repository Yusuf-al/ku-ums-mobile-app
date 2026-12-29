import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useDeleteAssessment, useTeacherAssessment } from "@/hooks/teacher";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { assessmentStatusTone } from "@/lib/assessments";
import { getAssessmentStatusLabel, getAssessmentTypeLabel, getSectionLabel, isQuizType, isResultPageType } from "@/lib/assessmentRules";
import { formatNumber } from "@/lib/format";
import { ApiError } from "@/lib/http";

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 8 }}>
      <Text muted>{label}</Text>
      <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

export default function TeacherAssessmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const detail = useTeacherAssessment(id);
  const remove = useDeleteAssessment();
  const { refreshing, onRefresh } = useRefresh(detail);

  const data = detail.data;
  const assessment = data?.assessment;
  const marked = data?.students.filter((s) => s.marksObtained !== null).length ?? 0;

  const confirmDelete = () => {
    if (!assessment) return;
    Alert.alert(
      "Delete assessment?",
      `"${assessment.name}" and every mark entered for it will be deleted. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () =>
            remove.mutate(assessment.id, {
              onSuccess: () => router.back(),
              onError: (error) =>
                Alert.alert("Couldn't delete", error instanceof ApiError || error instanceof Error ? error.message : "Failed to delete assessment."),
            }),
        },
      ]
    );
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Assessment" subtitle={data?.offeredCourse.course.courseCode} />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {detail.isPending ? (
        <SkeletonList count={2} lines={4} />
      ) : detail.isError ? (
        <ErrorState title="Couldn't load this assessment" onRetry={() => void detail.refetch()} />
      ) : !assessment || !data ? (
        <EmptyState icon="clipboard-outline" title="Assessment not found" actionLabel="Go back" onAction={() => router.back()} />
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <Text variant="title">{assessment.name}</Text>
            <Text muted>
              {data.offeredCourse.course.courseCode} · {data.offeredCourse.course.title}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <Badge label={getAssessmentStatusLabel(assessment.status)} tone={assessmentStatusTone(assessment.status)} dot />
              <Badge label={getAssessmentTypeLabel(assessment.type)} tone="info" />
              <Badge label={getSectionLabel(assessment.type, assessment.section)} tone="neutral" />
              {assessment.isRequired && <Badge label="Required" tone="warning" />}
            </View>
          </Card>

          <Card style={{ paddingVertical: 8 }}>
            <Fact label="Maximum marks" value={formatNumber(assessment.maxMarks)} />
            <Fact label="Students" value={String(data.students.length)} />
            <Fact label="Marks entered" value={`${marked} of ${data.students.length}`} />
          </Card>

          {isResultPageType(assessment.type) && (
            <Card style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Ionicons name="information-circle-outline" size={22} color={colors.status.warning.fg} />
              <Text style={{ flex: 1 }}>
                Attendance and final exam marks are entered on the web Create Result page. This assessment is not used anymore, so you can delete it.
              </Text>
            </Card>
          )}
          {isQuizType(assessment.type) && (
            <Card style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Ionicons name="desktop-outline" size={22} color={colors.primary} />
              <Text style={{ flex: 1 }}>Quiz questions and marks are managed on the web portal.</Text>
            </Card>
          )}

          {!isResultPageType(assessment.type) && !isQuizType(assessment.type) && (
            <Button label="Enter marks" icon="clipboard-outline" onPress={() => router.push(`/teacher/marks/${assessment.id}` as never)} />
          )}
          <Button label="Edit assessment" variant="secondary" icon="create-outline" onPress={() => router.push(`/teacher/edit-assessment/${assessment.id}` as never)} />
          <Button label="Delete assessment" icon="trash-outline" variant="destructive" onPress={confirmDelete} loading={remove.isPending} />
        </>
      )}
    </Screen>
  );
}
