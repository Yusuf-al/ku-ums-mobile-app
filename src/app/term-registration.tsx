import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, EmptyState, ErrorState, Screen, ScreenHeader, SectionHeader, Skeleton, SkeletonList, Text } from "@/components/ui";
import { ChoiceChips, NoticeCard, OfferedCourseRow } from "@/components/registration/Controls";
import { useOfferedCourses, useStudentProfile, useTermRegistration, useTerms } from "@/hooks/queries";
import { useMyPayment, usePaymentConfig } from "@/hooks/payment";
import { useNow } from "@/hooks/useNow";
import { useRefresh } from "@/hooks/useRefresh";
import { useTheme } from "@/theme/ThemeProvider";
import { zonedNow } from "@/lib/datetime";
import { cleanDisciplineName, formatNumber } from "@/lib/format";
import {
  ACADEMIC_YEARS,
  REGISTRATION_TERMS,
  buildNotices,
  findCurrentTerm,
  getClosedReason,
  isOpenForRegistration,
  missingForSubmit,
  selectedCourseIds,
  totalCredits,
} from "@/lib/termRegistration";
import { TermFeeCard } from "@/components/payment/TermFeeCard";
import { RequireRole } from "@/components/RequireRole";

function TermRegistrationScreen() {
  const { colors } = useTheme();
  const now = useNow();
  const profile = useStudentProfile();
  const terms = useTerms();
  const register = useTermRegistration();
  const { enabled: paymentsEnabled } = usePaymentConfig();
  const payment = useMyPayment();
  const { refreshing, onRefresh } = useRefresh(profile, terms, { refetch: async () => paymentsEnabled && payment.refetch() });

  const [academicYear, setAcademicYear] = useState("");
  const [regTerm, setRegTerm] = useState("");
  const [optionalPicks, setOptionalPicks] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const student = profile.data;
  const disciplineId = student?.disciplineId ?? student?.discipline?.id;

  // Registration is only possible for the current term, between its dates.
  const currentTerm = useMemo(() => findCurrentTerm(terms.data ?? []), [terms.data]);
  const closedReason = terms.isPending ? null : getClosedReason(currentTerm, zonedNow(now).dateKey);
  const openTerm = closedReason ? undefined : currentTerm;

  const query = useMemo(
    () =>
      disciplineId && openTerm && academicYear && regTerm
        ? { disciplineId, termId: openTerm.id, academicTerm: regTerm, academicYear, limit: 100 }
        : null,
    [disciplineId, openTerm, academicYear, regTerm]
  );
  const offered = useOfferedCourses(query);

  const offeredCourses = useMemo(() => (query ? (offered.data ?? []) : []), [query, offered.data]);
  const openCourses = useMemo(() => offeredCourses.filter(isOpenForRegistration), [offeredCourses]);
  const notices = useMemo(() => buildNotices(offeredCourses), [offeredCourses]);

  const selectedIds = useMemo(() => selectedCourseIds(openCourses, optionalPicks), [openCourses, optionalPicks]);
  const credits = totalCredits(openCourses, selectedIds);
  const missing = missingForSubmit({ academicYear, hasTerm: !!openTerm, regTerm, selectedCount: selectedIds.length });
  const optionalCourses = openCourses.filter((course) => !course.isCompulsory);
  const canSubmit = missing.length === 0 && !!student?.studentId && !register.isPending;

  // The list changes with year or term, so start the optional picks over.
  const pickYear = (value: string) => {
    setAcademicYear(value);
    setOptionalPicks([]);
  };
  const pickTerm = (value: string) => {
    setRegTerm(value);
    setOptionalPicks([]);
  };
  const toggle = (id: string) =>
    setOptionalPicks((previous) => (previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]));

  const submit = () => {
    if (!student?.studentId || !openTerm || !canSubmit) return;
    Alert.alert(
      "Submit registration?",
      `${selectedIds.length} course${selectedIds.length === 1 ? "" : "s"} · ${formatNumber(credits)} credits for ${openTerm.name}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Submit",
          onPress: () =>
            register.mutate(
              {
                studentId: student.studentId,
                academicTermId: openTerm.id,
                academicSession: openTerm.academicSession,
                academicYear,
                academicRegTerm: regTerm,
                courses: selectedIds.map((id) => ({ id })),
              },
              { onSuccess: () => setSubmitted(true) }
            ),
        },
      ]
    );
  };

  if (submitted) {
    return (
      <Screen edges={["top", "bottom"]} header={<ScreenHeader back title="Term registration" />}>
        <EmptyState
          icon="checkmark-circle-outline"
          title="Registration submitted"
          description="Your term registration was submitted successfully. It will be reviewed by your discipline office."
        />
        <TermFeeCard />
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Term registration" subtitle="Select your details and register for offered courses" />}
      onRefresh={onRefresh}
      refreshing={refreshing}
    >
      {profile.isPending || terms.isPending ? (
        <>
          <Skeleton height={110} radius={20} />
          <SkeletonList count={2} lines={3} />
        </>
      ) : profile.isError || !student ? (
        <ErrorState title="Couldn't load your profile" onRetry={() => void profile.refetch()} />
      ) : terms.isError ? (
        <ErrorState title="Couldn't load academic terms" onRetry={() => void terms.refetch()} />
      ) : (
        <>
          <Card style={{ gap: 6 }}>
            <Text variant="bodyStrong">{student.user.name}</Text>
            <Text variant="caption" muted>
              ID {student.studentId} · {cleanDisciplineName(student.discipline.name)}
            </Text>
            {!!openTerm && (
              <Text variant="caption" muted>
                {openTerm.name} · {openTerm.academicSession}
              </Text>
            )}
          </Card>

          <TermFeeCard />

          {!!closedReason && (
            <Card style={{ gap: 4, borderColor: colors.status.warning.fg }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.status.warning.fg} />
                <Text variant="bodyStrong">Registration is closed</Text>
              </View>
              <Text muted>{closedReason}</Text>
            </Card>
          )}

          {!closedReason && (
            <>
              <View style={{ gap: 12 }}>
                <SectionHeader title="1. Academic details" />
                <ChoiceChips label="Academic year" options={ACADEMIC_YEARS} value={academicYear} onChange={pickYear} />
                <ChoiceChips label="Registration term" options={REGISTRATION_TERMS} value={regTerm} onChange={pickTerm} />
              </View>

              <View style={{ gap: 12 }}>
                <SectionHeader title="2. Offered courses" />
                <Text variant="caption" muted>
                  Only open courses can be registered. Compulsory courses are selected automatically.
                </Text>
                {!query ? (
                  <EmptyState
                    icon="list-outline"
                    title="Complete the academic details first"
                    description="Select your academic year and registration term to see the offered courses."
                  />
                ) : offered.isPending ? (
                  <SkeletonList count={3} lines={2} />
                ) : offered.isError ? (
                  <ErrorState title="Couldn't load offered courses" onRetry={() => void offered.refetch()} />
                ) : (
                  <>
                    {openCourses.length > 0 && (
                      <>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <Text variant="label" muted>
                            {selectedIds.length} / {openCourses.length} selected
                          </Text>
                          {optionalCourses.length > 0 && (
                            <View style={{ flexDirection: "row", gap: 8 }}>
                              <Button
                                label="Select all"
                                size="sm"
                                variant="ghost"
                                fullWidth={false}
                                onPress={() => setOptionalPicks(optionalCourses.map((course) => course.id))}
                              />
                              <Button label="Clear" size="sm" variant="ghost" fullWidth={false} onPress={() => setOptionalPicks([])} />
                            </View>
                          )}
                        </View>
                        {openCourses.map((course) => (
                          <OfferedCourseRow
                            key={course.id}
                            course={course}
                            selected={selectedIds.includes(course.id)}
                            onToggle={() => toggle(course.id)}
                          />
                        ))}
                      </>
                    )}
                    {openCourses.length === 0 && notices.length === 0 && (
                      <EmptyState icon="book-outline" title="No offered courses" description="No courses are offered for this year and term yet." />
                    )}
                    {notices.map((notice) => (
                      <NoticeCard key={notice.key} notice={notice} />
                    ))}
                  </>
                )}
              </View>

              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <View>
                    <Text variant="caption" muted>
                      Selected courses
                    </Text>
                    <Text variant="title">{selectedIds.length}</Text>
                  </View>
                  {credits > 0 && (
                    <View style={{ alignItems: "flex-end" }}>
                      <Text variant="caption" muted>
                        Total credits
                      </Text>
                      <Text variant="title">{formatNumber(credits)}</Text>
                    </View>
                  )}
                </View>
                <Text
                  variant="caption"
                  color={missing.length === 0 ? colors.status.success.fg : colors.status.warning.fg}
                >
                  {missing.length === 0 ? "Ready to submit" : `Still needed: ${missing.join(", ")}`}
                </Text>
                {register.isError && (
                  <Text variant="caption" color={colors.status.error.fg}>
                    {register.error.message || "Failed to submit term registration."}
                  </Text>
                )}
                <Button label="Submit registration" icon="send-outline" onPress={submit} disabled={!canSubmit} loading={register.isPending} />
              </Card>
            </>
          )}
        </>
      )}
    </Screen>
  );
}

export default function TermRegistrationScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <TermRegistrationScreen />
    </RequireRole>
  );
}
