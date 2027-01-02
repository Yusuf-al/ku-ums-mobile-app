import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ClassChangeNote } from "@/components/schedule/ClassChangeNote";
import { Button, Card, EmptyState, ErrorState, Screen, ScreenHeader, Segmented, Skeleton, SkeletonList, Text, TextField } from "@/components/ui";
import { useChangeClass, useFreeTimes, useTeacherSchedule, type ClassChangeInput } from "@/hooks/teacher";
import { useNow } from "@/hooks/useNow";
import { addDays, dateKey, formatCalDate, formatDateKey, formatMinutes, MONTHS_SHORT, parseDateKey, toMinutes, WEEKDAYS_SHORT, zonedNow } from "@/lib/datetime";
import { classesOnDate, weeklyClasses } from "@/lib/schedule";
import { useTheme } from "@/theme/ThemeProvider";
import type { FreeTime } from "@/types/schedule";

const NOTE_MAX = 200;
const DAYS_SHOWN = 14;
/** Friday and Saturday, the same days as on the backend */
const WEEKEND = [5, 6];

type Mode = "cancel" | "move";

const MODES: { value: Mode; label: string }[] = [
  { value: "cancel", label: "Cancel class" },
  { value: "move", label: "Move class" },
];

const DONE: Record<ClassChangeInput["action"], string> = {
  cancel: "Class cancelled",
  move: "Class moved",
  restore: "Class put back",
};

function Chip({ label, caption, selected, onPress }: { label: string; caption?: string; selected: boolean; onPress: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={caption ? `${label}, ${caption}` : label}
      style={{
        alignItems: "center",
        minWidth: 58,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primary : colors.card,
      }}
    >
      <Text variant="label" color={selected ? colors.primaryForeground : colors.ink}>
        {label}
      </Text>
      {!!caption && (
        <Text variant="caption" color={selected ? colors.primaryForeground : colors.mutedForeground}>
          {caption}
        </Text>
      )}
    </Pressable>
  );
}

export default function ClassChangeScreen() {
  const { classScheduleId, date: dateText } = useLocalSearchParams<{ classScheduleId: string; date: string }>();
  const { colors, radius } = useTheme();
  const z = zonedNow(useNow());

  const schedule = useTeacherSchedule();
  const item = schedule.data?.find((s) => s.id === classScheduleId);
  const date = parseDateKey(dateText);
  // The weekly class and, when there is one, what was changed about it
  const original = item && date ? classesOnDate(weeklyClasses([item]), date, z, new Map())[0] : undefined;
  const changed = item && date ? classesOnDate([item], date, z, new Map()).find((c) => c.originalDate === dateText && c.notice) : undefined;
  const isCancelled = changed?.notice === "CANCELLED";

  const [chosenMode, setMode] = useState<Mode>("cancel");
  const mode = isCancelled ? "move" : chosenMode;
  const [note, setNote] = useState("");
  const [newDate, setNewDate] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ startTime: string; roomId: string } | null>(null);

  const free = useFreeTimes(classScheduleId, dateText, mode === "move" ? newDate : null);
  const change = useChangeClass(classScheduleId, dateText);

  // The list is renewed after a refusal, so a choice that is gone is no longer selected
  const slot = free.data?.times.find((t) => t.startTime === picked?.startTime);
  const room = slot?.rooms.find((r) => r.id === picked?.roomId);

  const header = <ScreenHeader back title="Change class" subtitle={original ? `${original.courseCode} · ${original.title}` : undefined} />;

  if (!original) {
    return (
      <Screen edges={["top", "bottom"]} header={header}>
        {schedule.isPending ? (
          <SkeletonList count={2} lines={4} />
        ) : schedule.isLoadingError ? (
          <ErrorState title="Couldn't load this class" onRetry={() => void schedule.refetch()} />
        ) : (
          <EmptyState icon="calendar-clear-outline" title="Class not found" description="It may no longer be on your timetable." actionLabel="Go back" onAction={() => router.back()} />
        )}
      </Screen>
    );
  }

  const days = Array.from({ length: DAYS_SHOWN + 8 }, (_, i) => addDays(z, i))
    .filter((d) => !WEEKEND.includes(d.weekday))
    .slice(0, DAYS_SHOWN);

  const canRestore =
    Boolean(changed) &&
    (original.originalDate > z.dateKey || (original.originalDate === z.dateKey && original.startMinutes > z.minutes));

  const pickSlot = (time: FreeTime) => setPicked({ startTime: time.startTime, roomId: time.rooms[0].id });

  const save = (input: ClassChangeInput) =>
    change.mutate(input, {
      onSuccess: ({ notifiedCount }) =>
        Alert.alert(DONE[input.action], notifiedCount > 0 ? `${notifiedCount} ${notifiedCount === 1 ? "person was" : "people were"} alerted.` : undefined, [
          { text: "Done", onPress: () => router.back() },
        ]),
      onError: (error) => Alert.alert("Not saved", error.message),
    });

  const confirm = () => {
    const text = note.trim() || undefined;
    if (mode === "cancel") {
      Alert.alert("Cancel this class?", `${original.courseCode} on ${formatDateKey(dateText)}. All students of the course get an alert.`, [
        { text: "Keep class", style: "cancel" },
        { text: "Cancel class", style: "destructive", onPress: () => save({ action: "cancel", note: text }) },
      ]);
      return;
    }
    if (!newDate || !slot || !room) return;
    Alert.alert("Move this class?", `${formatDateKey(newDate)}, ${slot.startTime}, room ${room.roomNo}. All students of the course get an alert.`, [
      { text: "Back", style: "cancel" },
      { text: "Move class", onPress: () => save({ action: "move", newDate, startTime: slot.startTime, classroomId: room.id, note: text }) },
    ]);
  };

  const restore = () =>
    Alert.alert("Put this class back?", `It takes place on ${formatDateKey(dateText)} at ${formatMinutes(original.startMinutes)} again. All students of the course get an alert.`, [
      { text: "No", style: "cancel" },
      { text: "Put back", onPress: () => save({ action: "restore" }) },
    ]);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.background }}>
      <Screen edges={["top", "bottom"]} header={header}>
        <Card style={{ gap: 8 }}>
          <Text variant="subheading">
            {formatCalDate(original.date, true)}, {formatMinutes(original.startMinutes)} - {formatMinutes(original.endMinutes)}
          </Text>
          {!!original.room && (
            <Text variant="caption" muted>
              {original.room}
            </Text>
          )}
          {changed && <ClassChangeNote item={changed} />}
          {canRestore && <Button size="sm" variant="secondary" icon="arrow-undo-outline" label="Put class back" disabled={change.isPending} onPress={restore} />}
        </Card>

        {isCancelled ? <Text variant="heading">Or give it a new time</Text> : <Segmented options={MODES} value={mode} onChange={setMode} />}

        {mode === "move" && (
          <>
            <View style={{ gap: 8 }}>
              <Text variant="label">New day</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {days.map((day) => {
                  const key = dateKey(day);
                  return (
                    <Chip
                      key={key}
                      label={`${day.day} ${MONTHS_SHORT[day.month]}`}
                      caption={key === z.dateKey ? "Today" : WEEKDAYS_SHORT[day.weekday]}
                      selected={key === newDate}
                      onPress={() => {
                        setNewDate(key);
                        setPicked(null);
                      }}
                    />
                  );
                })}
              </ScrollView>
            </View>

            {newDate && (
              <View style={{ gap: 8 }}>
                <Text variant="label">Free times</Text>
                <Text variant="caption" muted>
                  You, all your students and a room are free.
                </Text>
                {free.isPending ? (
                  <Skeleton height={44} />
                ) : free.isError ? (
                  <ErrorState title="Couldn't load the free times" message={free.error.message} onRetry={() => void free.refetch()} />
                ) : free.data.times.length === 0 ? (
                  <View style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.warning.bg }}>
                    <Ionicons name="information-circle" size={18} color={colors.status.warning.fg} />
                    <Text color={colors.status.warning.fg} style={{ flex: 1 }}>
                      {free.data.reason ?? "No free time on this day"}. Choose another day.
                    </Text>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {free.data.times.map((time) => (
                      <Chip
                        key={time.startTime}
                        label={formatMinutes(toMinutes(time.startTime) ?? 0)}
                        selected={time.startTime === slot?.startTime}
                        onPress={() => pickSlot(time)}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}

            {slot && (
              <View style={{ gap: 8 }}>
                <Text variant="label">Room</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {slot.rooms.map((option) => (
                    <Chip
                      key={option.id}
                      label={option.roomNo}
                      caption={option.academicBuilding?.name}
                      selected={option.id === room?.id}
                      onPress={() => setPicked({ startTime: slot.startTime, roomId: option.id })}
                    />
                  ))}
                </View>
              </View>
            )}
          </>
        )}

        <TextField
          label="Note for the students (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX}
          placeholder={mode === "cancel" ? "For example: I am at a conference" : "For example: bring your lab report"}
        />

        <Button
          label={mode === "cancel" ? "Cancel class and alert students" : "Move class and alert students"}
          icon="notifications-outline"
          variant={mode === "cancel" ? "destructive" : "primary"}
          loading={change.isPending}
          disabled={mode === "move" && !room}
          onPress={confirm}
        />
        <Text variant="caption" muted align="center">
          Only this date changes. The weekly timetable stays the same.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}
