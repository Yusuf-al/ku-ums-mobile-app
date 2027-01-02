import { useMemo, useState } from "react";
import { Alert, FlatList, Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, EmptyState, ErrorState, ScreenHeader, SkeletonList, Text, TextField } from "@/components/ui";
import { useAttendanceCheck, useAttendanceRoster, useMarkAttendance, useTeacherSchedule } from "@/hooks/teacher";
import { useNow } from "@/hooks/useNow";
import { useTheme } from "@/theme/ThemeProvider";
import { formatCalDate, formatMinutes, zonedNow } from "@/lib/datetime";
import { classesOnDate, takesPlace } from "@/lib/schedule";
import { buildMarkPayload, countMarks, marksFromSession, type MarkMap } from "@/lib/teacher/attendance";
import { formatPercent } from "@/lib/format";
import type { MarkStatus, RosterStudent, SessionStatus } from "@/types/teacher";

function StatusButton({ label, active, tone, onPress, disabled }: { label: string; active: boolean; tone: "success" | "error"; onPress: () => void; disabled: boolean }) {
  const { colors, radius } = useTheme();
  const palette = colors.status[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      style={{
        minWidth: 84,
        alignItems: "center",
        paddingVertical: 9,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: active ? palette.fg : colors.border,
        backgroundColor: active ? palette.bg : "transparent",
        opacity: disabled && !active ? 0.45 : 1,
      }}
    >
      <Text variant="label" color={active ? palette.fg : colors.mutedForeground}>
        {label}
      </Text>
    </Pressable>
  );
}

function StudentRow({ student, status, readOnly, onSet }: { student: RosterStudent; status: SessionStatus | undefined; readOnly: boolean; onSet: (s: MarkStatus) => void }) {
  return (
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 16, marginBottom: 10, paddingVertical: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {student.name}
        </Text>
        <Text variant="caption" muted>
          {student.studentCode} · {student.totalConductedLectures > 0 ? `${formatPercent(student.attendancePercentage)} so far` : "No classes yet"}
        </Text>
      </View>
      {readOnly && (!status || status === "NOT_MARKED") ? (
        <Badge label="Not marked" />
      ) : (
        <View style={{ flexDirection: "row", gap: 6 }}>
          <StatusButton label="Present" tone="success" active={status === "PRESENT"} disabled={readOnly} onPress={() => onSet("PRESENT")} />
          <StatusButton label="Absent" tone="error" active={status === "ABSENT"} disabled={readOnly} onPress={() => onSet("ABSENT")} />
        </View>
      )}
    </Card>
  );
}

export default function TakeAttendanceScreen() {
  const { classScheduleId } = useLocalSearchParams<{ classScheduleId: string }>();
  const { colors, radius } = useTheme();
  const now = useNow();
  const z = zonedNow(now);

  const schedule = useTeacherSchedule();
  const item = schedule.data?.find((s) => s.id === classScheduleId);
  const offeredCourseId = item?.offeredCourse.id ?? "";

  const roster = useAttendanceRoster(offeredCourseId);
  const check = useAttendanceCheck(item, z.dateKey);
  const mark = useMarkAttendance();

  const [marks, setMarks] = useState<MarkMap>({});
  const [query, setQuery] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  // A moved class is taken on its new date, a cancelled one not at all
  const occurrence = item ? classesOnDate([item], z, z, new Map()).find(takesPlace) : undefined;
  const isToday = Boolean(occurrence);
  const alreadyMarked = check.data?.alreadyMarked === true;
  const existing = useMemo(() => marksFromSession(check.data), [check.data]);
  const readOnly = alreadyMarked || !isToday;

  const statusOf = (id: string): SessionStatus | undefined => (readOnly ? existing[id] : marks[id]);

  const counts = countMarks(roster.data, readOnly ? (existing as MarkMap) : marks);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = roster.data?.students ?? [];
    return q ? list.filter((s) => s.name.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)) : list;
  }, [roster.data, query]);

  const setStatus = (studentId: string, status: MarkStatus) => {
    setSubmitError(null);
    setMarks((cur) => ({ ...cur, [studentId]: status }));
  };

  const markAllPresent = () => {
    setSubmitError(null);
    setMarks(Object.fromEntries((roster.data?.students ?? []).map((s) => [s.studentId, "PRESENT" as MarkStatus])));
  };

  const submit = () => {
    if (!item || !roster.data) return;
    const built = buildMarkPayload(offeredCourseId, item.id, roster.data, marks);
    if (!built.ok) {
      Alert.alert("Mark every student", `${built.unmarked} student${built.unmarked === 1 ? " is" : "s are"} still unmarked. Attendance can only be submitted once, so every student needs a status.`);
      return;
    }
    Alert.alert(
      "Submit attendance?",
      `${counts.present} present, ${counts.absent} absent.\n\nAttendance can't be changed after you submit it.`,
      [
        { text: "Review", style: "cancel" },
        {
          text: "Submit",
          onPress: () => {
            setSubmitError(null);
            mark.mutate(built.payload, {
              onSuccess: (result) =>
                Alert.alert("Attendance submitted", `${result.markedCount} students marked.`, [{ text: "Done", onPress: () => router.back() }]),
              onError: (error) => {
                setSubmitError(error.message);
                void check.refetch(); // it may have been submitted already (another device)
              },
            });
          },
        },
      ]
    );
  };

  const header = <ScreenHeader back title={item?.offeredCourse.course.courseCode ?? "Attendance"} subtitle={item?.offeredCourse.course.title} />;

  if (schedule.isPending || (item && (roster.isPending || check.isPending) && !roster.isError && !check.isError)) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={{ padding: 16 }}>
          <SkeletonList count={4} lines={2} />
        </View>
      </SafeAreaView>
    );
  }

  if (schedule.isError || !item) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={{ padding: 16 }}>
          {schedule.isError ? (
            <ErrorState title="Couldn't load this class" onRetry={() => void schedule.refetch()} />
          ) : (
            <EmptyState icon="calendar-clear-outline" title="Class not found" description="It may no longer be assigned to you." actionLabel="Go back" onAction={() => router.back()} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  if (roster.isError || check.isError) {
    const error = roster.error ?? check.error;
    return (
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
        {header}
        <View style={{ padding: 16 }}>
          <ErrorState
            title="Couldn't load the student list"
            message={error?.message}
            onRetry={() => {
              void roster.refetch();
              void check.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  const students = roster.data?.students ?? [];
  const canSubmit = !readOnly && students.length > 0 && counts.unmarked === 0 && !mark.isPending;

  const banner = alreadyMarked
    ? { tone: "success" as const, icon: "checkmark-circle" as const, text: "Attendance for this class has been submitted. It can't be changed." }
    : !isToday
      ? { tone: "warning" as const, icon: "information-circle" as const, text: "Attendance can only be taken on the day of the class." }
      : occurrence?.state === "ended"
        ? { tone: "error" as const, icon: "alert-circle" as const, text: "This class has ended and attendance hasn't been taken. You can still submit it today." }
        : occurrence?.state === "upcoming"
          ? { tone: "info" as const, icon: "time" as const, text: `This class starts at ${formatMinutes(occurrence.startMinutes)}. You can submit attendance once you're ready.` }
          : null;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {header}

      <FlatList
        data={filtered}
        keyExtractor={(s) => s.studentId}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 16 }}
        ListHeaderComponent={
          <View style={{ padding: 16, gap: 12 }}>
            <Card style={{ gap: 4 }}>
              <Text variant="subheading">{occurrence?.title ?? item.offeredCourse.course.title}</Text>
              <Text variant="caption" muted>
                {formatCalDate(z, true)}
                {occurrence ? ` · ${formatMinutes(occurrence.startMinutes)} - ${formatMinutes(occurrence.endMinutes)}` : ""}
                {occurrence?.room ? ` · ${occurrence.room}` : ""}
              </Text>
            </Card>

            {banner && (
              <View
                accessibilityRole="alert"
                style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status[banner.tone].bg }}
              >
                <Ionicons name={banner.icon} size={18} color={colors.status[banner.tone].fg} />
                <Text color={colors.status[banner.tone].fg} style={{ flex: 1 }}>
                  {banner.text}
                </Text>
              </View>
            )}

            <View style={{ flexDirection: "row", gap: 10 }}>
              {[
                { label: "Present", value: counts.present, color: colors.status.success.fg },
                { label: "Absent", value: counts.absent, color: colors.status.error.fg },
                { label: readOnly ? "Not marked" : "Unmarked", value: counts.unmarked, color: colors.mutedForeground },
              ].map((stat) => (
                <View key={stat.label} style={{ flex: 1, alignItems: "center", paddingVertical: 10, borderRadius: radius.xl, backgroundColor: colors.muted }}>
                  <Text variant="title" color={stat.color}>
                    {stat.value}
                  </Text>
                  <Text variant="caption" muted>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>

            {!readOnly && students.length > 0 && (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Button size="sm" variant="secondary" icon="checkmark-done-outline" label="Mark all present" onPress={markAllPresent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button size="sm" variant="ghost" label="Clear" onPress={() => setMarks({})} />
                </View>
              </View>
            )}

            {students.length > 8 && (
              <TextField label="Find a student" icon="search-outline" value={query} onChangeText={setQuery} placeholder="Name or ID" autoCorrect={false} autoCapitalize="none" />
            )}

            {!!submitError && (
              <View accessibilityRole="alert" style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.error.bg }}>
                <Ionicons name="alert-circle" size={18} color={colors.destructive} />
                <Text color={colors.status.error.fg} style={{ flex: 1 }}>
                  {submitError}
                </Text>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: 16 }}>
            <EmptyState
              icon="people-outline"
              title={students.length === 0 ? "No students enrolled" : "No matching students"}
              description={students.length === 0 ? "Nobody is registered for this course yet." : "Try a different name or ID."}
            />
          </View>
        }
        renderItem={({ item: student }) => (
          <StudentRow student={student} status={statusOf(student.studentId)} readOnly={readOnly} onSet={(s) => setStatus(student.studentId, s)} />
        )}
      />

      {!readOnly && (
        <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background, gap: 6 }}>
          {counts.unmarked > 0 && students.length > 0 && (
            <Text variant="caption" muted align="center">
              {counts.unmarked} student{counts.unmarked === 1 ? "" : "s"} left to mark
            </Text>
          )}
          <Button label="Submit attendance" icon="send-outline" onPress={submit} disabled={!canSubmit} loading={mark.isPending} />
        </View>
      )}
    </SafeAreaView>
  );
}
