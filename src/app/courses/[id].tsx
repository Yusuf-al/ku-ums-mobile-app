import { useMemo } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, Badge, Card, EmptyState, ErrorState, ProgressBar, Screen, ScreenHeader, SectionHeader, SkeletonList, Text } from "@/components/ui";
import { useAverageAttendance, useRegisteredCourses } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { accentFor } from "@/lib/accent";
import { assessmentStatusTone } from "@/lib/assessments";
import { getSectionLabel, isQuizType } from "@/lib/assessmentRules";
import { buildAttendanceMap, findCourseAttendance, getAttendanceLevel, LEVEL_META } from "@/lib/attendance";
import { buildRoomLabel } from "@/lib/schedule";
import { formatTimeRange, weekdayIndex, WEEKDAYS_FULL } from "@/lib/datetime";
import { formatNumber, formatPercent, titleCase } from "@/lib/format";
import { RequireRole } from "@/components/RequireRole";

function CourseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, scheme } = useTheme();
  const courses = useRegisteredCourses();
  const attendance = useAverageAttendance();
  const { refreshing, onRefresh } = useRefresh(courses, attendance);

  const item = courses.data?.find((c) => c.id === id);
  const accent = accentFor(item?.course.courseCode ?? "", scheme);

  const courseAttendance = useMemo(
    () => (item ? findCourseAttendance(buildAttendanceMap(attendance.data?.courses), item.course.courseCode) : undefined),
    [item, attendance.data]
  );

  const schedules = useMemo(
    () => [...(item?.classSchedules ?? [])].sort((a, b) => weekdayIndex(a.day) - weekdayIndex(b.day)),
    [item]
  );

  const attPct = courseAttendance?.attendancePercentage ?? null;
  const attMeta = attPct !== null ? LEVEL_META[getAttendanceLevel(attPct)] : null;

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title={item?.course.courseCode ?? "Course"} subtitle={item?.course.title} />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {courses.isPending ? (
        <SkeletonList count={3} />
      ) : courses.isLoadingError ? (
        <ErrorState title="Couldn't load this course" onRetry={() => void courses.refetch()} />
      ) : !item ? (
        <EmptyState icon="book-outline" title="Course not found" description="It may no longer be in your registered courses." actionLabel="Back to courses" onAction={() => router.replace("/courses" as never)} />
      ) : (
        <>
          <Card style={{ gap: 10, borderColor: accent.color }}>
            <Text variant="title">{item.course.title}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <Badge label={`${formatNumber(item.course.credit)} credits`} tone="info" />
              <Badge label={titleCase(item.status)} tone={item.status.toUpperCase() === "COMPLETED" ? "neutral" : "success"} />
            </View>
            {!!item.discipline && (
              <Text muted>
                {item.discipline.name} · {item.term?.name ?? item.academicTerm}, {item.academicYear}
              </Text>
            )}
          </Card>

          {attMeta && (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text variant="subheading">Attendance</Text>
                <Text variant="title" color={colors.status[attMeta.tone].fg}>
                  {formatPercent(attPct)}
                </Text>
              </View>
              <ProgressBar value={attPct ?? 0} color={colors.status[attMeta.tone].fg} />
              <Text variant="caption" muted>
                {courseAttendance?.totalPresent} present · {courseAttendance?.totalAbsent} absent of {courseAttendance?.totalConductedLectures} classes
              </Text>
            </Card>
          )}

          <View style={{ gap: 12 }}>
            <SectionHeader title="Instructors" />
            {(item.instructors ?? []).length === 0 ? (
              <Text muted>No instructor assigned yet.</Text>
            ) : (
              item.instructors?.map((instructor) => (
                <Card key={instructor.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Avatar name={instructor.name} uri={instructor.profileImage} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{instructor.name}</Text>
                    {!!instructor.designation && (
                      <Text variant="caption" muted>
                        {titleCase(instructor.designation)}
                      </Text>
                    )}
                  </View>
                </Card>
              ))
            )}
          </View>

          <View style={{ gap: 12 }}>
            <SectionHeader title="Weekly classes" />
            {schedules.length === 0 ? (
              <Text muted>No classes scheduled yet.</Text>
            ) : (
              schedules.map((s, index) => (
                <Card key={s.id ?? index} style={{ gap: 4 }}>
                  <Text variant="bodyStrong">{WEEKDAYS_FULL[weekdayIndex(s.day)] ?? s.day}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="time-outline" size={14} color={colors.mutedForeground} />
                    <Text variant="caption" muted>
                      {formatTimeRange(s.startTime, s.endTime)}
                    </Text>
                  </View>
                  {!!buildRoomLabel(s.classroom as never) && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Ionicons name="location-outline" size={14} color={colors.mutedForeground} />
                      <Text variant="caption" muted>
                        {buildRoomLabel(s.classroom as never)}
                      </Text>
                    </View>
                  )}
                </Card>
              ))
            )}
          </View>

          <View style={{ gap: 12 }}>
            <SectionHeader title="Assessments" />
            {(item.assessmentComponents ?? []).length === 0 ? (
              <Text muted>No assessments have been created for this course yet.</Text>
            ) : (
              item.assessmentComponents?.map((a) => (
                <Card key={a.id} onPress={() => router.push(`/assessments/${a.id}` as never)} style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>
                      {a.name}
                    </Text>
                    <Badge label={titleCase(a.status)} tone={assessmentStatusTone(a.status)} />
                  </View>
                  <Text variant="caption" muted>
                    {a.myMark
                      ? `Scored ${formatNumber(a.myMark.marksObtained)} / ${formatNumber(a.maxMarks)}`
                      : `${formatNumber(a.maxMarks)} marks`}
                    {a.type ? ` · ${getSectionLabel(a.type, a.section)}` : ""}
                    {isQuizType(a.type) ? " · Take on web" : ""}
                  </Text>
                </Card>
              ))
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

export default function CourseDetailScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <CourseDetailScreen />
    </RequireRole>
  );
}
