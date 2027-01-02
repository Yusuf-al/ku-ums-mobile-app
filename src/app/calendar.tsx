import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { OfflineNotice } from "@/components/OfflineNotice";
import { Card, EmptyState, ErrorState, Screen, ScreenHeader, SectionHeader, Skeleton, Text } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useAcademicCalendar } from "@/hooks/calendar";
import { useExamRoutine } from "@/hooks/queries";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { calendarEvents, comingEvents, groupByDate, monthOf, monthWeeks, shiftMonth, type CalendarEvent, type CalendarEventType } from "@/lib/calendar";
import { dateKey, formatDateKey, MONTHS_FULL, parseDateKey, WEEKDAYS_SHORT, zonedNow } from "@/lib/datetime";
import { useTheme } from "@/theme/ThemeProvider";
import type { StatusTone } from "@/theme/tokens";

const TYPE_META: Record<CalendarEventType, { label: string; tone: StatusTone; icon: React.ComponentProps<typeof Ionicons>["name"] }> = {
  HOLIDAY: { label: "Holiday", tone: "error", icon: "sunny-outline" },
  EXAM_DAY: { label: "Exam day", tone: "warning", icon: "document-text-outline" },
  MY_EXAM: { label: "Your exam", tone: "info", icon: "create-outline" },
};

function EventRow({ event, last }: { event: CalendarEvent; last: boolean }) {
  const { colors } = useTheme();
  const meta = TYPE_META[event.type];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
      <Ionicons name={meta.icon} size={20} color={colors.status[meta.tone].fg} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{event.title}</Text>
        <Text variant="caption" muted>
          {formatDateKey(event.date)}
          {event.detail ? ` · ${event.detail}` : ""}
        </Text>
      </View>
    </View>
  );
}

/** Holidays and exam days of the university. A student also sees their own exams. */
export default function CalendarScreen() {
  const { role } = useAuth();
  const { colors, radius } = useTheme();
  const z = zonedNow(useNow());

  const calendar = useAcademicCalendar();
  const isStudent = role === "STUDENT";
  const exams = useExamRoutine({ enabled: isStudent });
  const { refreshing, onRefresh } = useRefresh(calendar, ...(isStudent ? [exams] : []));

  const [month, setMonth] = useState(() => monthOf(z));
  const [selected, setSelected] = useState<string | null>(null);

  const events = useMemo(() => calendarEvents(calendar.data?.days ?? [], exams.data ?? []), [calendar.data, exams.data]);
  const byDate = useMemo(() => groupByDate(events), [events]);
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const types = (Object.keys(TYPE_META) as CalendarEventType[]).filter((type) => type !== "MY_EXAM" || isStudent);

  const first = parseDateKey(`${month}-01`)!;
  const listed = selected ? (byDate.get(selected) ?? []) : comingEvents(events, z).slice(0, 30);

  const go = (by: number) => {
    setMonth((current) => shiftMonth(current, by));
    setSelected(null);
  };

  const arrow = (icon: "chevron-back" | "chevron-forward", label: string, by: number) => (
    <Pressable onPress={() => go(by)} hitSlop={10} accessibilityRole="button" accessibilityLabel={label} style={{ padding: 6 }}>
      <Ionicons name={icon} size={22} color={colors.primary} />
    </Pressable>
  );

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Academic calendar" subtitle={calendar.data?.term?.name ?? "Holidays and exam days"} />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <OfflineNotice query={calendar} />

      {calendar.isPending ? (
        <Skeleton height={320} radius={24} />
      ) : calendar.isLoadingError ? (
        <ErrorState title="Couldn't load the calendar" onRetry={() => void calendar.refetch()} />
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              {arrow("chevron-back", "Previous month", -1)}
              <Text variant="heading">
                {MONTHS_FULL[first.month]} {first.year}
              </Text>
              {arrow("chevron-forward", "Next month", 1)}
            </View>

            <View style={{ flexDirection: "row" }}>
              {WEEKDAYS_SHORT.map((day) => (
                <Text key={day} variant="caption" muted align="center" style={{ flex: 1 }}>
                  {day}
                </Text>
              ))}
            </View>

            {weeks.map((week) => (
              <View key={dateKey(week[0])} style={{ flexDirection: "row" }}>
                {week.map((day) => {
                  const key = dateKey(day);
                  const inMonth = day.month === first.month;
                  const dayEvents = inMonth ? (byDate.get(key) ?? []) : [];
                  const holiday = dayEvents.find((event) => event.type === "HOLIDAY");
                  const isToday = key === z.dateKey;
                  const isSelected = key === selected;
                  const dots = [...new Set(dayEvents.map((event) => event.type))];
                  return (
                    <Pressable
                      key={key}
                      disabled={!inMonth}
                      onPress={() => setSelected(isSelected ? null : key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={[formatDateKey(key), ...dayEvents.map((event) => event.title)].join(", ")}
                      style={{ flex: 1, alignItems: "center", paddingVertical: 3 }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          alignItems: "center",
                          justifyContent: "center",
                          borderRadius: radius.lg,
                          borderWidth: isToday ? 1.5 : 0,
                          borderColor: colors.primary,
                          backgroundColor: isSelected ? colors.primary : holiday ? colors.status.error.bg : "transparent",
                        }}
                      >
                        {inMonth && (
                          <Text variant="bodyStrong" color={isSelected ? colors.primaryForeground : holiday ? colors.status.error.fg : colors.ink}>
                            {day.day}
                          </Text>
                        )}
                      </View>
                      <View style={{ flexDirection: "row", gap: 3, height: 6, marginTop: 2 }}>
                        {dots.map((type) => (
                          <View key={type} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.status[TYPE_META[type].tone].fg }} />
                        ))}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
              {types.map((type) => (
                <View key={type} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.status[TYPE_META[type].tone].fg }} />
                  <Text variant="caption" muted>
                    {TYPE_META[type].label}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <View style={{ gap: 8 }}>
            <SectionHeader
              title={selected ? formatDateKey(selected) : "Coming up"}
              actionLabel={selected ? "Show all" : undefined}
              onAction={() => setSelected(null)}
            />
            {listed.length === 0 ? (
              <EmptyState
                icon="calendar-clear-outline"
                title={selected ? "Nothing on this day" : "No holidays or exam days yet"}
                description={selected ? undefined : "They appear here when the university adds them."}
              />
            ) : (
              <Card style={{ paddingVertical: 4 }}>
                {listed.map((event, i) => (
                  <EventRow key={event.key} event={event} last={i === listed.length - 1} />
                ))}
              </Card>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}
