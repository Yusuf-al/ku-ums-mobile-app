import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, EmptyState, ErrorState, Screen, SectionHeader, Skeleton, SkeletonList, Text } from "@/components/ui";
import { ClassCard } from "@/components/schedule/ClassCard";
import { ChatEntryButton } from "@/components/chat/ChatEntryButton";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { AssessmentRow } from "@/components/assessments/AssessmentRow";
import {
  useAverageAttendance,
  useClassSchedule,
  useRegisteredCourses,
  useStudentAssessments,
  useStudentProfile, useExamRoutine } from "@/hooks/queries";
import { useNow } from "@/hooks/useNow";
import { useChatOverview } from "@/hooks/chat";
import { useClassAttendance } from "@/hooks/useClassAttendance";
import { useRefresh } from "@/hooks/useRefresh";
import { ExamCard } from "@/components/exam/ExamCard";
import { countdownLabel, upcomingExams } from "@/lib/exam";
import { useTheme } from "@/theme/ThemeProvider";
import { greetingFor, WEEKDAYS_FULL, MONTHS_FULL, zonedNow } from "@/lib/datetime";
import { HolidayBanner } from "@/components/calendar/HolidayBanner";
import { OfflineNotice } from "@/components/OfflineNotice";
import { buildInstructorMap, todaysClasses } from "@/lib/schedule";
import { buildMarkIndex, isActiveAssessment, sortUpcoming } from "@/lib/assessments";
import { cleanDisciplineName, formatPercent, toNumber } from "@/lib/format";
import { courseAccents } from "@/theme/tokens";
import { BrandFooter } from "@/components/Brand";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

const QUICK_ACCESS: { label: string; icon: IconName; href: string; accent: number }[] = [
  { label: "Schedule", icon: "calendar-outline", href: "/schedule", accent: 0 },
  { label: "Attendance", icon: "checkmark-circle-outline", href: "/attendance", accent: 2 },
  { label: "Courses", icon: "book-outline", href: "/courses", accent: 3 },
  { label: "Assessments", icon: "clipboard-outline", href: "/assessments", accent: 1 },
  { label: "Results", icon: "trophy-outline", href: "/results", accent: 1 },
  { label: "Exams", icon: "document-text-outline", href: "/exam-routine", accent: 0 },
];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="title" color="#ffffff">
        {value}
      </Text>
      <Text variant="caption" color="rgba(255,255,255,0.85)">
        {label}
      </Text>
    </View>
  );
}

export default function HomeScreen() {
  const { colors, radius, scheme } = useTheme();
  const now = useNow();
  const z = zonedNow(now);

  const profile = useStudentProfile();
  const courses = useRegisteredCourses();
  const schedule = useClassSchedule();
  const assessments = useStudentAssessments();
  const attendance = useAverageAttendance();
  const classAttendance = useClassAttendance();
  const exams = useExamRoutine();
  const chat = useChatOverview();
  const { refreshing, onRefresh } = useRefresh(profile, courses, schedule, assessments, attendance, classAttendance.daily, exams);

  const registered = useMemo(() => courses.data ?? [], [courses.data]);
  const instructors = useMemo(() => buildInstructorMap(registered), [registered]);
  const marks = useMemo(() => buildMarkIndex(registered), [registered]);

  const todayClasses = useMemo(
    () => todaysClasses(schedule.data ?? [], z, instructors),
    [schedule.data, z, instructors]
  );

  const upcomingAssessments = useMemo(
    () => sortUpcoming((assessments.data ?? []).filter((a) => isActiveAssessment(a.status))).slice(0, 3),
    [assessments.data]
  );

  const nextExam = useMemo(() => upcomingExams(exams.data ?? [], z)[0], [exams.data, z]);

  const term = registered[0]?.term;
  const credits = registered.reduce((sum, c) => sum + toNumber(c.course.credit), 0);
  const overall = attendance.data?.overall.attendancePercentage ?? null;
  const student = profile.data;

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 24 }}>
      {/* Greeting */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {profile.isPending ? (
          <>
            <Skeleton width={48} height={48} radius={24} />
            <View style={{ gap: 8, flex: 1 }}>
              <Skeleton width={120} height={12} />
              <Skeleton width={180} height={20} />
            </View>
          </>
        ) : (
          <>
            <Avatar name={student?.user.name} uri={student?.user.profileImage} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="caption" muted>
                {greetingFor(z.minutes)}
              </Text>
              <Text variant="title" numberOfLines={1}>
                {student?.user.name ?? "Student"}
              </Text>
              {!!student && (
                <Text variant="caption" muted numberOfLines={1}>
                  {cleanDisciplineName(student.discipline.name)} · {student.admissionSession}
                </Text>
              )}
            </View>
          </>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <NotificationBell />
          <ChatEntryButton unread={chat.totalUnread} />
        </View>
      </View>

      <OfflineNotice query={schedule} />

      {/* Current term */}
      {courses.isPending ? (
        <Skeleton height={132} radius={radius["3xl"]} />
      ) : (
        <LinearGradient
          colors={[colors.heroFrom, colors.heroTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: radius["3xl"], padding: 18, gap: 16 }}
        >
          <View>
            <Text variant="caption" color="rgba(255,255,255,0.85)">
              Current term
            </Text>
            <Text variant="title" color="#ffffff">
              {term ? term.name : "No registered term"}
            </Text>
            {!!term?.academicSession && (
              <Text variant="caption" color="rgba(255,255,255,0.85)">
                Session {term.academicSession}
              </Text>
            )}
          </View>
          <View style={{ flexDirection: "row" }}>
            <Stat label="Courses" value={String(registered.length)} />
            <Stat label="Credits" value={String(Number(credits.toFixed(2)))} />
            <Stat label="Attendance" value={formatPercent(overall)} />
          </View>
        </LinearGradient>
      )}

      {/* Quick access */}
      <View style={{ gap: 12 }}>
        <SectionHeader title="Quick access" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {QUICK_ACCESS.map((item) => {
            const accent = courseAccents[item.accent];
            const tint = scheme === "dark" ? accent.darkTint : accent.tint;
            return (
              <Pressable
                key={item.label}
                onPress={() => router.push(item.href as never)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => ({
                  width: "30.5%",
                  flexGrow: 1,
                  alignItems: "center",
                  gap: 8,
                  paddingVertical: 14,
                  borderRadius: radius["2xl"],
                  backgroundColor: tint,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Ionicons name={item.icon} size={26} color={accent.color} />
                <Text variant="label" color={colors.ink}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Next exam: only when one is published and still ahead */}
      {nextExam && (
        <View style={{ gap: 12 }}>
          <SectionHeader title="Next exam" actionLabel="See all" onAction={() => router.push("/exam-routine" as never)} />
          <ExamCard exam={nextExam} highlight={countdownLabel(nextExam.examDate, z)} />
        </View>
      )}

      {/* Today's classes */}
      <View style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <SectionHeader title="Today's class schedule" actionLabel="See all" onAction={() => router.push("/schedule" as never)} />
          <Text variant="caption" muted>
            {WEEKDAYS_FULL[z.weekday]} {z.day} {MONTHS_FULL[z.month]} · all lectures and lab sessions
          </Text>
        </View>
        <HolidayBanner date={z} />
        {schedule.isPending ? (
          <SkeletonList count={2} lines={4} />
        ) : schedule.isLoadingError ? (
          <ErrorState title="Couldn't load your classes" onRetry={() => void schedule.refetch()} />
        ) : todayClasses.length === 0 ? (
          <EmptyState icon="cafe-outline" title="No classes today" description="Enjoy the day. Your next classes are on the Schedule tab." />
        ) : (
          todayClasses.map((item) => (
            <ClassCard
              key={item.key}
              item={item}
              sessionStatus={classAttendance.statusFor(item, z)}
              courseAttendance={classAttendance.summaryFor(item.courseCode)}
              onPress={() => router.push("/schedule" as never)}
            />
          ))
        )}
      </View>

      {/* Upcoming assessments */}
      <View style={{ gap: 12 }}>
        <SectionHeader title="Upcoming assessments" actionLabel="See all" onAction={() => router.push("/assessments" as never)} />
        {assessments.isPending ? (
          <SkeletonList count={2} />
        ) : assessments.isLoadingError ? (
          <ErrorState title="Couldn't load your assessments" onRetry={() => void assessments.refetch()} />
        ) : upcomingAssessments.length === 0 ? (
          <EmptyState icon="clipboard-outline" title="Nothing pending" description="Planned and in-progress assessments will appear here." />
        ) : (
          upcomingAssessments.map((item) => (
            <AssessmentRow
              key={item.id}
              assessment={item}
              mark={marks.get(item.id)}
              onPress={() => router.push(`/assessments/${item.id}` as never)}
            />
          ))
        )}
      </View>

      <BrandFooter portal="Student" />
    </Screen>
  );
}
