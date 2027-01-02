import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Avatar, EmptyState, ErrorState, Screen, SectionHeader, Skeleton, SkeletonList, Text } from "@/components/ui";
import { ChatEntryButton } from "@/components/chat/ChatEntryButton";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { TeacherClassCard } from "@/components/teacher/TeacherClassCard";
import { useChatOverview } from "@/hooks/chat";
import { useAssignedCourses, useAttendanceChecks, useTeacherProfile, useTeacherSchedule } from "@/hooks/teacher";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { greetingFor, MONTHS_FULL, WEEKDAYS_FULL, zonedNow } from "@/lib/datetime";
import { classesOnDate, takesPlace } from "@/lib/schedule";
import { HolidayBanner } from "@/components/calendar/HolidayBanner";
import { OfflineNotice } from "@/components/OfflineNotice";
import { activeSchedules, canChangeClass, schedulesHeldToday, taskState } from "@/lib/teacher/attendance";
import { BrandFooter } from "@/components/Brand";

const NO_INSTRUCTORS = new Map<string, string[]>();

function Stat({ label, value }: { label: string; value: number }) {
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

export default function TeacherHomeScreen() {
  const { colors, radius } = useTheme();
  const now = useNow();
  const z = zonedNow(now);

  const profile = useTeacherProfile();
  const schedule = useTeacherSchedule();
  const assigned = useAssignedCourses();
  const chat = useChatOverview();

  const schedules = useMemo(() => activeSchedules(schedule.data ?? []), [schedule.data]);
  const todaySchedules = schedulesHeldToday(schedules, z);
  const checks = useAttendanceChecks(todaySchedules, z.dateKey);

  const { refreshing, onRefresh } = useRefresh(profile, schedule, assigned, { refetch: checks.refetch });

  const classes = classesOnDate(schedules, z, z, NO_INSTRUCTORS);
  const enrolled = useMemo(() => new Map((assigned.data ?? []).map((c) => [c.id, c.enrolledStudentsCount])), [assigned.data]);

  const states = classes.map((c) => (takesPlace(c) ? taskState(c, checks.markedById.get(c.scheduleId)) : null));
  const taken = states.filter((s) => s === "TAKEN").length;
  const notTaken = states.filter((s) => s === "NOT_TAKEN").length;
  const toDo = states.filter((s) => s === "PENDING" || s === "DUE").length;

  const teacher = profile.data;
  const shortcuts = [
    { label: "Schedule", icon: "calendar-outline" as const, run: () => router.push("/teacher/schedule" as never) },
    { label: "New assessment", icon: "add-circle-outline" as const, run: () => router.push("/teacher/create-assessment" as never) },
    { label: "Course chat", icon: "chatbubbles-outline" as const, run: () => router.push("/chat" as never) },
  ];

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing} contentStyle={{ gap: 24 }}>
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
            <Avatar name={teacher?.user.name} uri={teacher?.user.profileImage} size={52} />
            <View style={{ flex: 1 }}>
              <Text variant="caption" muted>
                {greetingFor(z.minutes)}
              </Text>
              <Text variant="title" numberOfLines={1}>
                {teacher?.user.name ?? "Teacher"}
              </Text>
              {!!teacher && (
                <Text variant="caption" muted numberOfLines={1}>
                  {teacher.discipline.name.replace(/\s+discipline$/i, "")}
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

      {/* Today at a glance */}
      <LinearGradient
        colors={[colors.heroFrom, colors.heroTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: radius["3xl"], padding: 18, gap: 16 }}
      >
        <View>
          <Text variant="caption" color="rgba(255,255,255,0.85)">
            Today
          </Text>
          <Text variant="title" color="#ffffff">
            {WEEKDAYS_FULL[z.weekday]}, {z.day} {MONTHS_FULL[z.month]}
          </Text>
        </View>
        <View style={{ flexDirection: "row" }}>
          <Stat label="Classes" value={classes.filter(takesPlace).length} />
          <Stat label="Taken" value={taken} />
          <Stat label="To do" value={toDo} />
          <Stat label="Not taken" value={notTaken} />
        </View>
      </LinearGradient>

      <View style={{ flexDirection: "row", gap: 10 }}>
        {shortcuts.map((item) => (
          <Pressable
            key={item.label}
            onPress={item.run}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flex: 1,
              alignItems: "center",
              gap: 8,
              paddingVertical: 14,
              paddingHorizontal: 6,
              borderRadius: radius["2xl"],
              backgroundColor: colors.secondary,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons name={item.icon} size={24} color={colors.primary} />
            <Text variant="label" color={colors.ink} align="center">
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <View style={{ gap: 2 }}>
          <SectionHeader title="Today's class schedule" actionLabel="See all" onAction={() => router.push("/teacher/schedule" as never)} />
          <Text variant="caption" muted>
            All lectures and lab sessions you teach today
          </Text>
        </View>

        <HolidayBanner date={z} />

        {schedule.isPending ? (
          <SkeletonList count={2} lines={4} />
        ) : schedule.isLoadingError ? (
          <ErrorState title="Couldn't load your classes" onRetry={() => void schedule.refetch()} />
        ) : classes.length === 0 ? (
          <EmptyState icon="cafe-outline" title="No classes today" description="Your weekly timetable is on the Schedule tab." />
        ) : (
          classes.map((item, i) => (
            <TeacherClassCard
              key={item.key}
              item={item}
              task={states[i] ?? null}
              enrolled={enrolled.get(item.offeredCourseId)}
              onOpen={takesPlace(item) ? () => router.push(`/teacher/attendance/${item.scheduleId}` as never) : undefined}
              onChange={
                canChangeClass(item, z, states[i] ?? null)
                  ? () => router.push(`/teacher/class-change/${item.scheduleId}?date=${item.originalDate}` as never)
                  : undefined
              }
            />
          ))
        )}

        {checks.isError && !schedule.isLoadingError && (
          <Text variant="caption" muted align="center">
            Some attendance statuses could not be checked. Pull down to retry.
          </Text>
        )}
      </View>

      <BrandFooter portal="Teacher" />
    </Screen>
  );
}
