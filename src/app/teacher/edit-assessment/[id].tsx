import { useState } from "react";
import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { AssessmentFormFields } from "@/components/teacher/AssessmentFormFields";
import { useAssignedCourses, useTeacherAssessment, useUpdateAssessment } from "@/hooks/teacher";
import { useTheme } from "@/theme/ThemeProvider";
import { CREATABLE_ASSESSMENT_TYPES, isResultPageType, type AssessmentType } from "@/lib/assessmentRules";
import { validateAssessmentForm, valuesFromAssessment, type AssessmentFormErrors, type AssessmentFormValues } from "@/lib/teacher/assessmentForm";
import { ApiError } from "@/lib/http";
import type { TeacherAssessmentDetail } from "@/types/teacher";

function EditForm({ detail, existingNames }: { detail: TeacherAssessmentDetail; existingNames: string[] }) {
  const { colors, radius } = useTheme();
  const update = useUpdateAssessment();
  const { assessment } = detail;

  const [values, setValues] = useState<AssessmentFormValues>(() => valuesFromAssessment(assessment));
  const [errors, setErrors] = useState<AssessmentFormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  // An old attendance / final exam assessment keeps its type; nothing else can be switched to those.
  const types: AssessmentType[] = CREATABLE_ASSESSMENT_TYPES.map((type) => type.value);
  if (isResultPageType(assessment.type)) types.push(assessment.type as AssessmentType);

  const patch = <K extends keyof AssessmentFormValues>(key: K, value: AssessmentFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError(null);
  };

  const submit = () => {
    const result = validateAssessmentForm(values, {
      existingNames: existingNames.filter((name) => name !== assessment.name),
      allowedTypes: types,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    // Like the web, ask before saving: a change can alter students' marks.
    Alert.alert("Update assessment?", "Changing the type, section or maximum marks can change students' results.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm & update",
        onPress: () =>
          update.mutate(
            { assessmentId: assessment.id, payload: result.payload },
            {
              onSuccess: () => Alert.alert("Assessment updated", undefined, [{ text: "Done", onPress: () => router.back() }]),
              onError: (error) =>
                setServerError(error instanceof ApiError || error instanceof Error ? error.message : "Failed to update assessment."),
            }
          ),
      },
    ]);
  };

  return (
    <>
      <AssessmentFormFields values={values} errors={errors} types={types} onChange={patch} />

      {!!serverError && (
        <View accessibilityRole="alert" style={{ flexDirection: "row", gap: 8, padding: 12, borderRadius: radius.lg, backgroundColor: colors.status.error.bg }}>
          <Ionicons name="alert-circle" size={18} color={colors.destructive} />
          <Text color={colors.status.error.fg} style={{ flex: 1 }}>
            {serverError}
          </Text>
        </View>
      )}

      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
        </View>
        <View style={{ flex: 1.4 }}>
          <Button label="Save changes" icon="checkmark" onPress={submit} loading={update.isPending} />
        </View>
      </View>
    </>
  );
}

export default function EditAssessmentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useTeacherAssessment(id);
  const courses = useAssignedCourses();

  // Names used by the other assessments of this course (names are unique per course).
  const course = courses.data?.find((c) => c.id === detail.data?.assessment.offeredCourseId);
  const existingNames = (course?.assessmentComponents ?? []).map((a) => a.name);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Edit assessment" subtitle={detail.data?.offeredCourse.course.courseCode} />}
    >
      {detail.isPending ? (
        <SkeletonList count={2} lines={4} />
      ) : detail.isError || !detail.data ? (
        <ErrorState title="Couldn't load this assessment" onRetry={() => void detail.refetch()} />
      ) : (
        <EditForm key={detail.data.assessment.id} detail={detail.data} existingNames={existingNames} />
      )}
    </Screen>
  );
}
