import { useMemo } from "react";
import { View } from "react-native";
import { ClassCard } from "@/components/schedule/ClassCard";
import { EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useClassSchedule, useRegisteredCourses } from "@/hooks/queries";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { dateKey, formatCalDate, zonedNow } from "@/lib/datetime";
import { buildInstructorMap, dayLabel, upcomingOccurrences, type ClassOccurrence } from "@/lib/schedule";
import { OfflineNotice } from "@/components/OfflineNotice";
import { RequireRole } from "@/components/RequireRole";

function UpcomingClassesScreen() {
  const now = useNow();
  const schedule = useClassSchedule();
  const courses = useRegisteredCourses();
  const { refreshing, onRefresh } = useRefresh(schedule, courses);

  const instructors = useMemo(() => buildInstructorMap(courses.data ?? []), [courses.data]);
  const occurrences = useMemo(
    () => upcomingOccurrences(schedule.data ?? [], now, instructors, { limit: 40, horizonDays: 7 }),
    [schedule.data, now, instructors]
  );

  const groups = useMemo(() => {
    const z = zonedNow(now);
    const byDay = new Map<string, { title: string; items: ClassOccurrence[] }>();
    occurrences.forEach((item) => {
      const key = dateKey(item.date);
      const label = dayLabel(item.date, z);
      const title = label ? `${label} · ${formatCalDate(item.date)}` : formatCalDate(item.date);
      byDay.set(key, byDay.get(key) ?? { title, items: [] });
      byDay.get(key)!.items.push(item);
    });
    return [...byDay.values()];
  }, [occurrences, now]);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Upcoming classes" subtitle="Next 7 days" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <OfflineNotice query={schedule} />
      {schedule.isPending ? (
        <SkeletonList count={3} lines={4} />
      ) : schedule.isLoadingError ? (
        <ErrorState title="Couldn't load your classes" onRetry={() => void schedule.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState icon="calendar-clear-outline" title="No classes in the next 7 days" description="Check the schedule tab for your full weekly timetable." />
      ) : (
        groups.map((group) => (
          <View key={group.title} style={{ gap: 10 }}>
            <Text variant="subheading">{group.title}</Text>
            {group.items.map((item) => (
              <ClassCard key={item.key} item={item} />
            ))}
          </View>
        ))
      )}
    </Screen>
  );
}

export default function UpcomingClassesScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <UpcomingClassesScreen />
    </RequireRole>
  );
}
