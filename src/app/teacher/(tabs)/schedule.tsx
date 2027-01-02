import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { TeacherClassCard } from "@/components/teacher/TeacherClassCard";
import { useAssignedCourses, useAttendanceChecks, useTeacherSchedule } from "@/hooks/teacher";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { formatCalDate, sameDate, WEEKDAYS_FULL, WEEKDAYS_SHORT, weekDates, zonedNow } from "@/lib/datetime";
import { classesOnDate, takesPlace, weeklyClasses } from "@/lib/schedule";
import { HolidayBanner } from "@/components/calendar/HolidayBanner";
import { OfflineNotice } from "@/components/OfflineNotice";
import { activeSchedules, canChangeClass, schedulesHeldToday, taskState } from "@/lib/teacher/attendance";

type Range = "this" | "next" | "all";

const RANGES: { value: Range; label: string }[] = [
  { value: "this", label: "This week" },
  { value: "next", label: "Next week" },
  { value: "all", label: "All" },
];

const NO_INSTRUCTORS = new Map<string, string[]>();

export default function TeacherScheduleScreen() {
  const { colors, radius } = useTheme();
  const now = useNow();
  const z = zonedNow(now);

  const schedule = useTeacherSchedule();
  const assigned = useAssignedCourses();

  const items = useMemo(() => activeSchedules(schedule.data ?? []), [schedule.data]);
  const todayItems = schedulesHeldToday(items, z);
  const checks = useAttendanceChecks(todayItems, z.dateKey);
  const { refreshing, onRefresh } = useRefresh(schedule, assigned, { refetch: checks.refetch });

  const [range, setRange] = useState<Range>("this");
  const [weekday, setWeekday] = useState<number | null>(null);
  const selectedWeekday = weekday ?? z.weekday;

  const enrolled = useMemo(() => new Map((assigned.data ?? []).map((c) => [c.id, c.enrolledStudentsCount])), [assigned.data]);

  const dates = useMemo(() => weekDates(z, range === "next" ? 1 : 0), [z.dateKey, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedDate = dates.find((d) => d.weekday === selectedWeekday) ?? dates[0];

  const dayClasses = selectedDate ? classesOnDate(items, selectedDate, z, NO_INSTRUCTORS) : [];
  const grouped = weekDates(z, 0)
    .map((date) => ({ date, classes: classesOnDate(weeklyClasses(items), date, z, NO_INSTRUCTORS) }))
    .filter((group) => group.classes.length > 0);

  return (
    <Screen header={<ScreenHeader title="Class schedule" subtitle="Your weekly timetable" />} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 16 }}>
      <OfflineNotice query={schedule} />
      <Segmented options={RANGES} value={range} onChange={setRange} />

      {range !== "all" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {dates.map((date) => {
            const selected = date.weekday === selectedWeekday;
            const today = sameDate(date, z);
            const hasClasses = classesOnDate(items, date, z, NO_INSTRUCTORS).some(takesPlace);
            return (
              <Pressable
                key={date.weekday}
                onPress={() => setWeekday(date.weekday)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${WEEKDAYS_FULL[date.weekday]} ${date.day}${today ? ", today" : ""}`}
                style={{
                  width: 56,
                  alignItems: "center",
                  gap: 4,
                  paddingVertical: 10,
                  borderRadius: radius.xl,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : today ? colors.ring : colors.border,
                  backgroundColor: selected ? colors.primary : colors.card,
                }}
              >
                <Text variant="caption" color={selected ? colors.primaryForeground : colors.mutedForeground}>
                  {WEEKDAYS_SHORT[date.weekday]}
                </Text>
                <Text variant="subheading" color={selected ? colors.primaryForeground : colors.ink}>
                  {date.day}
                </Text>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: hasClasses ? (selected ? colors.primaryForeground : colors.primary) : "transparent" }} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {range !== "all" && selectedDate && <HolidayBanner date={selectedDate} />}

      {schedule.isPending ? (
        <SkeletonList count={3} lines={4} />
      ) : schedule.isLoadingError ? (
        <ErrorState title="Couldn't load your schedule" onRetry={() => void schedule.refetch()} />
      ) : range === "all" ? (
        grouped.length === 0 ? (
          <EmptyState icon="calendar-clear-outline" title="No classes assigned" description="Your timetable will appear here once classes are assigned to you." />
        ) : (
          grouped.map((group) => (
            <View key={group.date.weekday} style={{ gap: 10 }}>
              <Text variant="subheading">{WEEKDAYS_FULL[group.date.weekday]}</Text>
              {group.classes.map((item) => (
                <TeacherClassCard key={item.key} item={{ ...item, state: "scheduled" }} task={null} enrolled={enrolled.get(item.offeredCourseId)} />
              ))}
            </View>
          ))
        )
      ) : dayClasses.length === 0 ? (
        <EmptyState icon="cafe-outline" title="No classes this day" description={selectedDate ? `Nothing is scheduled for ${formatCalDate(selectedDate)}.` : undefined} />
      ) : (
        <View style={{ gap: 12 }}>
          {dayClasses.map((item) => {
            // Attendance state is only known for today's classes.
            const task = item.isToday && takesPlace(item) ? taskState(item, checks.markedById.get(item.scheduleId)) : null;
            return (
              <TeacherClassCard
                key={item.key}
                item={item}
                task={task}
                enrolled={enrolled.get(item.offeredCourseId)}
                onOpen={item.isToday && takesPlace(item) ? () => router.push(`/teacher/attendance/${item.scheduleId}` as never) : undefined}
                onChange={
                  canChangeClass(item, z, task)
                    ? () => router.push(`/teacher/class-change/${item.scheduleId}?date=${item.originalDate}` as never)
                    : undefined
                }
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}
