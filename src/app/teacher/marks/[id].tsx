import { useMemo, useState } from "react";
import { Alert, FlatList, TextInput, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, EmptyState, ErrorState, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { useSaveMarks, useTeacherAssessment } from "@/hooks/teacher";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";
import { formatNumber } from "@/lib/format";
import { ApiError } from "@/lib/http";
import { getSectionLabel, isQuizType, isResultPageType } from "@/lib/assessmentRules";
import {
  REMARKS_MAX_LENGTH,
  buildMarksPayload,
  canEditStudent,
  changedStudents,
  hasMarkErrors,
  isMarksEditable,
  isScaled,
  lockMessage,
  marksError,
  marksSavedCount,
  sanitizeMarksInput,
  scaledMarks,
  toRow,
  toRows,
  type MarkRow,
  type MarkRows,
} from "@/lib/teacher/marks";
import type { AssessmentStudent } from "@/types/teacher";

function Notice({ icon, text, tone }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string; tone: "warning" | "info" }) {
  const { colors } = useTheme();
  const palette = tone === "warning" ? colors.status.warning : colors.status.info;
  return (
    <View style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: 14, backgroundColor: palette.bg }}>
      <Ionicons name={icon} size={18} color={palette.fg} />
      <Text color={palette.fg} style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}

interface StudentRowProps {
  index: number;
  student: AssessmentStudent;
  row: MarkRow;
  maxMarks: number;
  scaled: boolean;
  editable: boolean;
  onChange: (studentId: string, patch: Partial<MarkRow>) => void;
}

function StudentMarkRow({ index, student, row, maxMarks, scaled, editable, onChange }: StudentRowProps) {
  const { colors, radius } = useTheme();
  const canEdit = canEditStudent(editable, student);
  const error = marksError(row.marks, maxMarks);
  const saved = student.marksObtained !== null && student.marksObtained !== undefined;

  const inputStyle = {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.foreground,
    backgroundColor: canEdit ? colors.card : colors.muted,
    borderWidth: 1,
    borderColor: error ? colors.destructive : colors.input,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    height: 46,
  } as const;

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text variant="caption" muted style={{ width: 24 }}>
          {index + 1}
        </Text>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {student.name}
          </Text>
          <Text variant="caption" muted>
            {student.uid}
          </Text>
        </View>
        {student.isFinalized ? (
          <Badge label="Finalized" tone="neutral" />
        ) : saved ? (
          <Badge label="Saved" tone="success" />
        ) : (
          <Badge label="Pending" tone="warning" />
        )}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <TextInput
          accessibilityLabel={`Marks for ${student.name}`}
          editable={canEdit}
          value={row.marks}
          onChangeText={(text) => onChange(student.studentId, { marks: sanitizeMarksInput(text) })}
          keyboardType="decimal-pad"
          placeholder="-"
          placeholderTextColor={colors.mutedForeground}
          selectTextOnFocus
          style={[inputStyle, { width: 96, textAlign: "center" }]}
        />
        <Text muted>/ {formatNumber(maxMarks)}</Text>
        {scaled && (
          <View style={{ marginLeft: "auto", alignItems: "flex-end" }}>
            <Text variant="caption" muted>
              Scaled /30
            </Text>
            <Text variant="bodyStrong">{scaledMarks(row.marks, maxMarks)}</Text>
          </View>
        )}
      </View>
      {!!error && (
        <Text variant="caption" color={colors.destructive}>
          {error}
        </Text>
      )}

      <TextInput
        accessibilityLabel={`Remarks for ${student.name}`}
        editable={canEdit}
        value={row.remarks}
        onChangeText={(text) => onChange(student.studentId, { remarks: text })}
        placeholder="Optional remarks"
        placeholderTextColor={colors.mutedForeground}
        maxLength={REMARKS_MAX_LENGTH}
        style={inputStyle}
      />
    </Card>
  );
}

export default function TeacherMarksScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const detail = useTeacherAssessment(id);
  const save = useSaveMarks(id);
  // Only what the teacher typed; everything else comes from the server, so a refetch after saving starts clean.
  const [edits, setEdits] = useState<MarkRows>({});

  const data = detail.data;
  const assessment = data?.assessment;
  const students = useMemo(() => data?.students ?? [], [data]);
  const maxMarks = Number(assessment?.maxMarks ?? 0);
  const editable = isMarksEditable(assessment?.status);

  const rows = useMemo<MarkRows>(() => ({ ...toRows(students), ...edits }), [students, edits]);

  const changed = useMemo(() => changedStudents(students, rows, editable), [students, rows, editable]);
  const hasErrors = hasMarkErrors(students, rows, maxMarks);
  const blocked = !!assessment && (isResultPageType(assessment.type) || isQuizType(assessment.type));

  const onChange = (studentId: string, patch: Partial<MarkRow>) =>
    setEdits((current) => ({ ...current, [studentId]: { ...(current[studentId] ?? rows[studentId] ?? { marks: "", remarks: "" }), ...patch } }));

  const submit = () => {
    if (!assessment || changed.length === 0 || hasErrors) return;
    Alert.alert(
      "Confirm marks submission",
      `You are about to save marks for ${changed.length} student${changed.length === 1 ? "" : "s"} in "${assessment.name}". Please check the values before confirming.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm & save marks",
          onPress: () =>
            save.mutate(buildMarksPayload(changed, rows), {
              onSuccess: () => {
                setEdits({});
                Alert.alert("Saved", "Marks saved successfully.");
              },
              onError: (error) =>
                Alert.alert("Couldn't save marks", error instanceof ApiError || error instanceof Error ? error.message : "Failed to save marks."),
            }),
        },
      ]
    );
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/teacher"));
  const confirmBack = () => {
    if (changed.length === 0) return goBack();
    Alert.alert("Discard changes?", `${changed.length} edited row${changed.length === 1 ? " is" : "s are"} not saved yet.`, [
      { text: "Keep editing", style: "cancel" },
      { text: "Discard", style: "destructive", onPress: goBack },
    ]);
  };

  const header = (
    <ScreenHeader
      back
      title="Enter marks"
      subtitle={data ? `${data.offeredCourse.course.courseCode} · ${assessment?.name}` : undefined}
    />
  );

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      {detail.isPending ? (
        <View style={{ padding: 16 }}>
          <SkeletonList count={3} lines={3} />
        </View>
      ) : detail.isError ? (
        <View style={{ padding: 16 }}>
          <ErrorState title="Couldn't load this assessment" onRetry={() => void detail.refetch()} />
        </View>
      ) : !assessment ? (
        <View style={{ padding: 16 }}>
          <EmptyState icon="clipboard-outline" title="Assessment not found" actionLabel="Go back" onAction={goBack} />
        </View>
      ) : blocked ? (
        <View style={{ padding: 16 }}>
          <Notice
            icon="information-circle-outline"
            tone="info"
            text={
              isResultPageType(assessment.type)
                ? "Attendance and final exam marks are entered on the web Create Result page."
                : "Quiz questions and marks are managed on the web portal."
            }
          />
        </View>
      ) : (
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <FlatList
            data={students}
            keyExtractor={(s) => s.studentId}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 12 }}
            ListHeaderComponent={
              <View style={{ gap: 12, marginBottom: 4 }}>
                <Card style={{ gap: 6 }}>
                  <Text variant="heading">{assessment.name}</Text>
                  <Text muted>
                    {students.length} student{students.length === 1 ? "" : "s"} · out of {formatNumber(maxMarks)}
                    {isScaled(assessment.type) ? ` · scaled to 30, best of the section counts` : ""}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                    <Badge label={getSectionLabel(assessment.type, assessment.section)} tone="neutral" />
                    <Badge label={`${marksSavedCount(students)} of ${students.length} saved`} tone="info" />
                  </View>
                </Card>
                {!editable && <Notice icon="lock-closed-outline" tone="warning" text={lockMessage(assessment.status)} />}
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                icon="people-outline"
                title="No students enrolled"
                description="Students will appear here once they register for this course."
              />
            }
            renderItem={({ item, index }) => (
              <StudentMarkRow
                index={index}
                student={item}
                row={rows[item.studentId] ?? toRow(item)}
                maxMarks={maxMarks}
                scaled={isScaled(assessment.type)}
                editable={editable}
                onChange={onChange}
              />
            )}
          />
          <View style={{ padding: 16, paddingTop: 8, gap: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background }}>
            {hasErrors && (
              <Text variant="caption" color={colors.destructive}>
                Fix the highlighted marks before saving.
              </Text>
            )}
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button label="Close" variant="secondary" onPress={confirmBack} />
              </View>
              <View style={{ flex: 2 }}>
                <Button
                  label={`Save marks${changed.length > 0 ? ` (${changed.length})` : ""}`}
                  icon="save-outline"
                  onPress={submit}
                  loading={save.isPending}
                  disabled={!editable || changed.length === 0 || hasErrors || save.isPending}
                />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
