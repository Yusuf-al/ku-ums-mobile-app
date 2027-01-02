import { useMemo } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ExamCard } from "@/components/exam/ExamCard";
import { EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useExamRoutine } from "@/hooks/queries";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { zonedNow } from "@/lib/datetime";
import { countdownLabel, formatExamDate, groupExamsByDate, isUpcomingExam } from "@/lib/exam";
import { OfflineNotice } from "@/components/OfflineNotice";
import { RequireRole } from "@/components/RequireRole";

function ExamRoutineScreen() {
  const { colors } = useTheme();
  const now = useNow();
  const routine = useExamRoutine();
  const { refreshing, onRefresh } = useRefresh(routine);

  const z = useMemo(() => zonedNow(now), [now]);
  const groups = useMemo(() => groupExamsByDate(routine.data ?? []), [routine.data]);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Exam routine" subtitle="Published exams for your registered courses" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      <OfflineNotice query={routine} />
      {routine.isPending ? (
        <SkeletonList count={3} lines={3} />
      ) : routine.isLoadingError ? (
        <ErrorState title="Couldn't load the exam routine" onRetry={() => void routine.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No exam routine yet"
          description="No exam routine has been published for your courses yet."
        />
      ) : (
        groups.map(([date, exams]) => (
          <View key={date} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="calendar-outline" size={16} color={colors.primary} />
              <Text variant="subheading">{formatExamDate(date)}</Text>
            </View>
            {exams.map((exam) => (
              <ExamCard
                key={`${exam.examSessionId}-${exam.course.courseCode}-${exam.examType}`}
                exam={exam}
                highlight={isUpcomingExam(exam, z) ? countdownLabel(exam.examDate, z) : undefined}
              />
            ))}
          </View>
        ))
      )}
      <Text variant="caption" muted align="center">
        Times are Bangladesh time.
      </Text>
    </Screen>
  );
}

export default function ExamRoutineScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <ExamRoutineScreen />
    </RequireRole>
  );
}
