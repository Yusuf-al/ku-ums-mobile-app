import { useMemo } from "react";
import { View } from "react-native";
import { Badge, Card, EmptyState, ErrorState, ProgressRing, Screen, ScreenHeader, SectionHeader, Skeleton, SkeletonList, Text } from "@/components/ui";
import { CourseAttendanceCard, type CourseAttendanceRow } from "@/components/attendance/CourseAttendanceCard";
import { useAverageAttendance, useDailyAttendance, useRegisteredCourses } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { attendanceTone, buildAttendanceMap, findCourseAttendance, getAttendanceLevel, LEVEL_META } from "@/lib/attendance";
import { formatIsoDate, formatTimeRange } from "@/lib/datetime";
import { formatPercent, titleCase } from "@/lib/format";

function Summary({ label, value, color }: { label: string; value: number; color?: string }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 12, borderRadius: radius.xl, backgroundColor: colors.muted }}>
      <Text variant="title" color={color}>
        {value}
      </Text>
      <Text variant="caption" muted>
        {label}
      </Text>
    </View>
  );
}

export default function AttendanceScreen() {
  const { colors } = useTheme();
  const average = useAverageAttendance();
  const courses = useRegisteredCourses();
  const daily = useDailyAttendance();
  const { refreshing, onRefresh } = useRefresh(average, courses, daily);

  // One row per REGISTERED course; a course missing from the attendance data shows no percentage.
  const rows = useMemo<CourseAttendanceRow[]>(() => {
    const map = buildAttendanceMap(average.data?.courses);
    return (courses.data ?? [])
      .map((item) => {
        const match = findCourseAttendance(map, item.course.courseCode);
        return {
          id: item.id,
          courseCode: item.course.courseCode,
          title: item.course.title,
          conducted: match?.totalConductedLectures ?? 0,
          present: match?.totalPresent ?? 0,
          absent: match?.totalAbsent ?? 0,
          percentage: match?.attendancePercentage ?? null,
        };
      })
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  }, [courses.data, average.data]);

  const recent = useMemo(
    () =>
      [...(daily.data ?? [])]
        .sort((a, b) => b.classSession.sessionDate.localeCompare(a.classSession.sessionDate))
        .slice(0, 8),
    [daily.data]
  );

  const overall = average.data?.overall;
  const pct = overall?.attendancePercentage ?? null;
  const level = pct !== null ? getAttendanceLevel(pct) : null;
  const meta = level ? LEVEL_META[level] : null;
  const ringColor = meta ? colors.status[meta.tone].fg : colors.mutedForeground;

  const loading = average.isPending || courses.isPending;

  return (
    <Screen header={<ScreenHeader title="Attendance" subtitle="Course-wise attendance this term" />} onRefresh={onRefresh} refreshing={refreshing}>
      {loading ? (
        <>
          <Skeleton height={230} radius={24} />
          <SkeletonList count={2} lines={4} />
        </>
      ) : average.isLoadingError || courses.isLoadingError ? (
        <ErrorState
          title="Couldn't load attendance"
          onRetry={() => {
            void average.refetch();
            void courses.refetch();
          }}
        />
      ) : rows.length === 0 ? (
        <EmptyState icon="checkmark-circle-outline" title="No registered courses" description="Your attendance will appear here after you register for a term." />
      ) : (
        <>
          <Card style={{ alignItems: "center", gap: 14 }}>
            <ProgressRing value={pct ?? 0} color={ringColor} size={160} stroke={14}>
              <Text variant="display" color={ringColor}>
                {formatPercent(pct)}
              </Text>
              <Text variant="caption" muted>
                Overall
              </Text>
            </ProgressRing>
            {meta && <Badge label={meta.label} tone={meta.tone} dot />}
            <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
              <Summary label="Conducted" value={overall?.totalConductedLectures ?? 0} />
              <Summary label="Present" value={overall?.totalPresent ?? 0} color={colors.status.success.fg} />
              <Summary label="Absent" value={overall?.totalAbsent ?? 0} color={colors.status.error.fg} />
            </View>
          </Card>

          <View style={{ gap: 12 }}>
            <SectionHeader title="By course" />
            {rows.map((row) => (
              <CourseAttendanceCard key={row.id} row={row} />
            ))}
          </View>

          <View style={{ gap: 12 }}>
            <SectionHeader title="Recent records" />
            {daily.isPending ? (
              <SkeletonList count={2} lines={2} />
            ) : daily.isLoadingError ? (
              <ErrorState title="Couldn't load recent records" onRetry={() => void daily.refetch()} />
            ) : recent.length === 0 ? (
              <EmptyState icon="time-outline" title="No records yet" description="Marked classes will be listed here." />
            ) : (
              recent.map((record, index) => {
                const schedule = record.classSession.classSchedule;
                return (
                  <Card key={`${schedule.id}-${record.classSession.sessionDate}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {schedule.offeredCourse.course.title}
                      </Text>
                      <Text variant="caption" muted>
                        {formatIsoDate(record.classSession.sessionDate)} · {formatTimeRange(record.classSession.startTime, record.classSession.endTime)}
                      </Text>
                    </View>
                    <Badge label={titleCase(record.status)} tone={attendanceTone(record.status)} />
                  </Card>
                );
              })
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
