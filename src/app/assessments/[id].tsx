import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Card, EmptyState, ErrorState, ProgressBar, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useRegisteredCourses, useStudentAssessments } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { assessmentStatusTone, assessmentTypeLabel, buildMarkIndex } from "@/lib/assessments";
import { getSectionLabel, isQuizType } from "@/lib/assessmentRules";
import { formatIsoDateTime } from "@/lib/datetime";
import { formatNumber, titleCase, toNumber } from "@/lib/format";
import { RequireRole } from "@/components/RequireRole";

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

function AssessmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const assessments = useStudentAssessments();
  const courses = useRegisteredCourses();
  const { refreshing, onRefresh } = useRefresh(assessments, courses);

  // The list endpoint is the source for the item; fall back to the course's own
  // assessment component (opened from the course screen) if it is not in the list.
  const fromList = assessments.data?.find((a) => a.id === id);
  const component = (() => {
    for (const course of courses.data ?? []) {
      const found = course.assessmentComponents?.find((a) => a.id === id);
      if (found) return { found, course };
    }
    return null;
  })();

  const mark = buildMarkIndex(courses.data ?? []).get(id);

  const view = fromList
    ? {
        name: fromList.name,
        type: fromList.type,
        status: fromList.status,
        max: fromList.maxMarks,
        section: fromList.section,
        required: fromList.isRequired,
        courseCode: fromList.offeredCourse.course.courseCode,
        courseTitle: fromList.offeredCourse.course.title,
        quiz: fromList.quiz ?? null,
      }
    : component
      ? {
          name: component.found.name,
          type: component.found.type ?? null,
          status: component.found.status,
          max: component.found.maxMarks,
          section: component.found.section ?? null,
          required: null,
          courseCode: component.course.course.courseCode,
          courseTitle: component.course.course.title,
          quiz: null,
        }
      : null;

  const loading = assessments.isPending || courses.isPending;
  const failed = assessments.isLoadingError && courses.isLoadingError;

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Assessment" subtitle={view?.courseCode} />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {loading ? (
        <SkeletonList count={2} lines={4} />
      ) : failed ? (
        <ErrorState title="Couldn't load this assessment" onRetry={() => void assessments.refetch()} />
      ) : !view ? (
        <EmptyState icon="clipboard-outline" title="Assessment not found" actionLabel="Back to assessments" onAction={() => router.replace("/assessments" as never)} />
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <Text variant="title">{view.name}</Text>
            <Text muted>
              {view.courseCode} · {view.courseTitle}
            </Text>
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              <Badge label={titleCase(view.status)} tone={assessmentStatusTone(view.status)} dot />
              {!!view.type && <Badge label={assessmentTypeLabel(view.type)} tone="info" />}
              {view.required === true && <Badge label="Required" tone="warning" />}
            </View>
          </Card>

          <Card style={{ gap: 12 }}>
            <Text variant="subheading">Your marks</Text>
            {mark ? (
              <>
                <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
                  <Text variant="display" color={colors.status.success.fg}>
                    {formatNumber(mark.marksObtained)}
                  </Text>
                  <Text variant="subheading" muted style={{ paddingBottom: 4 }}>
                    / {formatNumber(view.max)}
                  </Text>
                </View>
                <ProgressBar
                  value={toNumber(view.max) > 0 ? (toNumber(mark.marksObtained) / toNumber(view.max)) * 100 : 0}
                  color={colors.status.success.fg}
                />
                {!!mark.remarks && (
                  <View style={{ padding: 12, borderRadius: 12, backgroundColor: colors.muted }}>
                    <Text variant="label" muted>
                      Teacher&apos;s remarks
                    </Text>
                    <Text>{mark.remarks}</Text>
                  </View>
                )}
                {!!mark.evaluatedAt && (
                  <Text variant="caption" muted>
                    Marked {formatIsoDateTime(mark.evaluatedAt)}
                  </Text>
                )}
              </>
            ) : (
              <Text muted>Not marked yet. Your score will appear here once it&apos;s evaluated.</Text>
            )}
          </Card>

          <Card style={{ paddingVertical: 8 }}>
            <Fact label="Maximum marks" value={formatNumber(view.max)} />
            {!!view.type && <Fact label="Section" value={getSectionLabel(view.type, view.section)} />}
            {isQuizType(view.type) && !!view.quiz && (
              <>
                <Fact label="Quiz opens" value={formatIsoDateTime(view.quiz.startAt)} />
                <Fact label="Quiz closes" value={formatIsoDateTime(view.quiz.endAt)} />
              </>
            )}
          </Card>

          {isQuizType(view.type) && (
            <Card style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
              <Ionicons name="desktop-outline" size={22} color={colors.primary} />
              <Text style={{ flex: 1 }}>Quizzes are taken on the web portal. Open the web app on a computer to attempt this quiz.</Text>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

export default function AssessmentDetailScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <AssessmentDetailScreen />
    </RequireRole>
  );
}
