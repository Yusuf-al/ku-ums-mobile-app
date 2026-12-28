import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Badge, Button, Card, EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { useTeacherAssessments } from "@/hooks/teacher";
import { useRefresh } from "@/hooks/useRefresh";
import { assessmentStatusTone } from "@/lib/assessments";
import {
  getAssessmentStatusLabel,
  getAssessmentTypeLabel,
  getSectionLabel,
  matchesSectionFilter,
  type SectionFilterValue,
} from "@/lib/assessmentRules";
import { formatNumber } from "@/lib/format";
import type { TeacherAssessment } from "@/types/teacher";

const FILTERS: { value: SectionFilterValue; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "SECTION_1", label: "Section 1" },
  { value: "SECTION_2", label: "Section 2" },
  { value: "NONE", label: "No section" },
];

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <Text variant="title">{value}</Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </Card>
  );
}

export default function TeacherAssessmentsScreen() {
  const list = useTeacherAssessments();
  const { refreshing, onRefresh } = useRefresh(list);
  const [filter, setFilter] = useState<SectionFilterValue>("ALL");

  const items = useMemo(() => list.data ?? [], [list.data]);
  const stats = useMemo(
    () => ({
      total: items.length,
      inProgress: items.filter((a) => a.status === "IN_PROGRESS").length,
      completed: items.filter((a) => a.status === "COMPLETED").length,
    }),
    [items]
  );

  // Grouped by course, like the web course page.
  const groups = useMemo(() => {
    const byCourse = new Map<string, { title: string; items: TeacherAssessment[] }>();
    items
      .filter((a) => matchesSectionFilter(a, filter))
      .forEach((a) => {
        const course = a.offeredCourse?.course;
        const entry = byCourse.get(a.offeredCourseId) ?? {
          title: course ? `${course.courseCode} · ${course.title}` : "Course",
          items: [],
        };
        entry.items.push(a);
        byCourse.set(a.offeredCourseId, entry);
      });
    return [...byCourse.entries()];
  }, [items, filter]);

  return (
    <Screen
      header={<ScreenHeader title="Assessments" subtitle="Create, edit and delete for your courses" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <Button label="New assessment" icon="add-circle-outline" onPress={() => router.push("/teacher/create-assessment" as never)} />

      {list.isPending ? (
        <SkeletonList count={3} lines={3} />
      ) : list.isError ? (
        <ErrorState title="Couldn't load your assessments" onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon="clipboard-outline" title="No assessments yet" description="Assessments you create for your courses will appear here." />
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Stat label="Total" value={stats.total} />
            <Stat label="In progress" value={stats.inProgress} />
            <Stat label="Completed" value={stats.completed} />
          </View>

          <Segmented options={FILTERS} value={filter} onChange={setFilter} />

          {groups.length === 0 ? (
            <EmptyState icon="funnel-outline" title="Nothing in this section" description="Try another section filter." />
          ) : (
            groups.map(([courseId, group]) => (
              <View key={courseId} style={{ gap: 10 }}>
                <Text variant="subheading" numberOfLines={2}>
                  {group.title}
                </Text>
                {group.items.map((a) => (
                  <Card
                    key={a.id}
                    onPress={() => router.push(`/teacher/assessment/${a.id}` as never)}
                    accessibilityLabel={`${a.name}, ${getAssessmentTypeLabel(a.type)}`}
                    style={{ gap: 6 }}
                  >
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
                        {a.name}
                      </Text>
                      <Badge label={getAssessmentStatusLabel(a.status)} tone={assessmentStatusTone(a.status)} />
                    </View>
                    <Text variant="caption" muted>
                      {getAssessmentTypeLabel(a.type)} · {getSectionLabel(a.type, a.section)} · {formatNumber(a.maxMarks)} marks
                    </Text>
                  </Card>
                ))}
              </View>
            ))
          )}
        </>
      )}
    </Screen>
  );
}
