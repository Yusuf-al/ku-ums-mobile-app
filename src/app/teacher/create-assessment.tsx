import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, EmptyState, ErrorState, Screen, ScreenHeader, SkeletonList, Text } from "@/components/ui";
import { AssessmentFormFields, FieldError } from "@/components/teacher/AssessmentFormFields";
import { useActiveAssignedCourses, useCreateAssessment } from "@/hooks/teacher";
import { useTheme } from "@/theme/ThemeProvider";
import { CREATABLE_ASSESSMENT_TYPES } from "@/lib/assessmentRules";
import {
  EMPTY_ASSESSMENT_FORM,
  validateAssessmentForm,
  type AssessmentFormErrors,
  type AssessmentFormValues,
} from "@/lib/teacher/assessmentForm";
import { ApiError } from "@/lib/http";

const TYPES = CREATABLE_ASSESSMENT_TYPES.map((type) => type.value);

/** New Assessment: the same fields as the web dialog. */
export default function CreateAssessmentScreen() {
  const { courseId: initialCourseId } = useLocalSearchParams<{ courseId?: string }>();
  const { colors, radius } = useTheme();

  const courses = useActiveAssignedCourses();
  const create = useCreateAssessment();

  const [courseId, setCourseId] = useState<string | null>(initialCourseId ?? null);
  const [values, setValues] = useState<AssessmentFormValues>(EMPTY_ASSESSMENT_FORM);
  const [errors, setErrors] = useState<AssessmentFormErrors>({});
  const [courseError, setCourseError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  // With one course there is nothing to choose.
  const selectedId = courseId ?? (courses.data.length === 1 ? (courses.data[0]?.id ?? null) : null);
  const course = courses.data.find((c) => c.id === selectedId);

  const patch = <K extends keyof AssessmentFormValues>(key: K, value: AssessmentFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setServerError(null);
  };

  const submit = () => {
    if (!course) {
      setCourseError("Choose the course this assessment belongs to");
      return;
    }
    setCourseError(null);

    const result = validateAssessmentForm(values, {
      existingNames: (course.assessmentComponents ?? []).map((a) => a.name),
      allowedTypes: TYPES,
    });
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }

    create.mutate(
      { offeredCourseId: course.id, payload: result.payload },
      {
        onSuccess: (created) =>
          Alert.alert("Assessment created", `"${created.name}" was added to ${course.course.courseCode}.`, [
            { text: "Done", onPress: () => router.back() },
          ]),
        onError: (error) =>
          setServerError(error instanceof ApiError || error instanceof Error ? error.message : "Could not create the assessment."),
      }
    );
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      header={
        <ScreenHeader
          back
          title="New assessment"
          subtitle={course ? `${course.course.courseCode} · ${course.course.title}` : "The best score of each section counts towards the result"}
        />
      }
    >
      {courses.isPending ? (
        <SkeletonList count={3} lines={3} />
      ) : courses.isError ? (
        <ErrorState title="Couldn't load your courses" onRetry={() => void courses.refetch()} />
      ) : courses.data.length === 0 ? (
        <EmptyState icon="school-outline" title="No courses assigned" description="You can create assessments once a course is assigned to you." actionLabel="Go back" onAction={() => router.back()} />
      ) : (
        <>
          {courses.data.length > 1 && (
            <View style={{ gap: 8 }}>
              <Text variant="label" color={colors.secondaryForeground}>
                Course *
              </Text>
              {courses.data.map((c) => {
                const selected = c.id === selectedId;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setCourseId(c.id);
                      setCourseError(null);
                      setErrors({});
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      padding: 12,
                      borderRadius: radius.xl,
                      borderWidth: selected ? 2 : 1,
                      borderColor: selected ? colors.primary : colors.border,
                      backgroundColor: selected ? colors.secondary : colors.card,
                    }}
                  >
                    <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? colors.primary : colors.mutedForeground} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {c.course.title}
                      </Text>
                      <Text variant="caption" muted>
                        {c.course.courseCode}
                        {c.term ? ` · ${c.term.name}` : ""}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              <FieldError message={courseError ?? undefined} />
            </View>
          )}

          <AssessmentFormFields values={values} errors={errors} types={TYPES} onChange={patch} />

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
              <Button label="Create assessment" icon="add" onPress={submit} loading={create.isPending} />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}
