import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { ClassCard } from "@/components/schedule/ClassCard";
import { EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { useClassSchedule, useRegisteredCourses } from "@/hooks/queries";
import { useNow } from "@/hooks/useNow";
import { useClassAttendance } from "@/hooks/useClassAttendance";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { sameDate, WEEKDAYS_FULL, WEEKDAYS_SHORT, weekDates, zonedNow, formatCalDate } from "@/lib/datetime";
import { buildInstructorMap, classesOnDate, takesPlace, weeklyClasses } from "@/lib/schedule";
import { HolidayBanner } from "@/components/calendar/HolidayBanner";
import { OfflineNotice } from "@/components/OfflineNotice";

type Range = "this" | "next" | "all";

const RANGES: { value: Range; label: string }[] = [
  { value: "this", label: "This week" },
  { value: "next", label: "Next week" },
  { value: "all", label: "All" },
];

export default function ScheduleScreen() {
  const { colors, radius } = useTheme();
  const now = useNow();
  const z = zonedNow(now);

  const schedule = useClassSchedule();
  const courses = useRegisteredCourses();
  const classAttendance = useClassAttendance();
  const { refreshing, onRefresh } = useRefresh(schedule, courses, classAttendance.daily, classAttendance.average);

  const [range, setRange] = useState<Range>("this");
  // Picked by weekday so the selection survives switching weeks.
  const [weekday, setWeekday] = useState<number | null>(null);
  const selectedWeekday = weekday ?? z.weekday;

  const instructors = useMemo(() => buildInstructorMap(courses.data ?? []), [courses.data]);
  const items = useMemo(() => schedule.data ?? [], [schedule.data]);

  const dates = useMemo(() => weekDates(z, range === "next" ? 1 : 0), [z.dateKey, range]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedDate = dates.find((d) => d.weekday === selectedWeekday) ?? dates[0];

  const dayClasses = useMemo(
    () => (selectedDate ? classesOnDate(items, selectedDate, z, instructors) : []),
    [items, selectedDate, z, instructors]
  );

  const grouped = useMemo(
    () =>
      weekDates(z, 0)
        .map((date) => ({ date, classes: classesOnDate(weeklyClasses(items), date, z, instructors) }))
        .filter((group) => group.classes.length > 0),
    [items, z, instructors]
  );

  return (
    <Screen header={<ScreenHeader title="Class schedule" subtitle="Your weekly timetable" />} onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 16 }}>
      <OfflineNotice query={schedule} />
      <Segmented options={RANGES} value={range} onChange={setRange} />

      {range !== "all" && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {dates.map((date) => {
            const selected = date.weekday === selectedWeekday;
            const today = sameDate(date, z);
            const hasClasses = classesOnDate(items, date, z, instructors).some(takesPlace);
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
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: hasClasses ? (selected ? colors.primaryForeground : colors.primary) : "transparent",
                  }}
                />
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
          <EmptyState icon="calendar-clear-outline" title="No classes scheduled" description="Your timetable will appear here once classes are assigned." />
        ) : (
          grouped.map((group) => (
            <View key={group.date.weekday} style={{ gap: 10 }}>
              <Text variant="subheading">{WEEKDAYS_FULL[group.date.weekday]}</Text>
              {group.classes.map((item) => (
                <ClassCard key={item.key} item={{ ...item, state: "scheduled" }} />
              ))}
            </View>
          ))
        )
      ) : dayClasses.length === 0 ? (
        <EmptyState
          icon="cafe-outline"
          title="No classes this day"
          description={selectedDate ? `Nothing is scheduled for ${formatCalDate(selectedDate)}.` : undefined}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {dayClasses.map((item) => (
            <ClassCard
              key={item.key}
              item={item}
              sessionStatus={classAttendance.statusFor(item, z)}
              courseAttendance={classAttendance.summaryFor(item.courseCode)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
