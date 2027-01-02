import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AssessmentRow } from "@/components/assessments/AssessmentRow";
import { Card, EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { useRegisteredCourses, useStudentAssessments } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { buildMarkIndex, isActiveAssessment, isCompletedAssessment, sortUpcoming } from "@/lib/assessments";
import { RequireRole } from "@/components/RequireRole";

type Filter = "upcoming" | "completed" | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
];

const EMPTY_COPY: Record<Filter, { title: string; description: string }> = {
  upcoming: { title: "Nothing pending", description: "Planned and in-progress assessments will appear here." },
  completed: { title: "No completed assessments", description: "Assessments appear here once they are completed." },
  all: { title: "No assessments yet", description: "Your course assessments will appear here when they are published." },
};

function AssessmentsScreen() {
  const assessments = useStudentAssessments();
  const courses = useRegisteredCourses();
  const { refreshing, onRefresh } = useRefresh(assessments, courses);
  const [filter, setFilter] = useState<Filter>("upcoming");

  const all = useMemo(() => assessments.data ?? [], [assessments.data]);
  const marks = useMemo(() => buildMarkIndex(courses.data ?? []), [courses.data]);

  const counts = useMemo(
    () => ({
      upcoming: all.filter((a) => isActiveAssessment(a.status)).length,
      completed: all.filter((a) => isCompletedAssessment(a.status)).length,
      total: all.length,
    }),
    [all]
  );

  const visible = useMemo(() => {
    if (filter === "upcoming") return sortUpcoming(all.filter((a) => isActiveAssessment(a.status)));
    if (filter === "completed") return all.filter((a) => isCompletedAssessment(a.status));
    return all;
  }, [all, filter]);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Assessments" subtitle="Assignments, labs, presentations, exams and quizzes" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
      contentStyle={{ gap: 14 }}
    >
      <View style={{ flexDirection: "row", gap: 10 }}>
        {[
          { label: "Upcoming", value: counts.upcoming },
          { label: "Completed", value: counts.completed },
          { label: "Total", value: counts.total },
        ].map((stat) => (
          <Card key={stat.label} style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 12 }}>
            <Text variant="title">{stat.value}</Text>
            <Text variant="caption" muted>
              {stat.label}
            </Text>
          </Card>
        ))}
      </View>

      <Segmented options={FILTERS} value={filter} onChange={setFilter} />

      {assessments.isPending ? (
        <SkeletonList count={4} />
      ) : assessments.isLoadingError ? (
        <ErrorState title="Couldn't load assessments" onRetry={() => void assessments.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState icon="clipboard-outline" {...EMPTY_COPY[filter]} />
      ) : (
        visible.map((item) => (
          <AssessmentRow key={item.id} assessment={item} mark={marks.get(item.id)} onPress={() => router.push(`/assessments/${item.id}` as never)} />
        ))
      )}
    </Screen>
  );
}

export default function AssessmentsScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <AssessmentsScreen />
    </RequireRole>
  );
}
