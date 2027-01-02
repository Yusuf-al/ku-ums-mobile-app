import { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { CourseCard } from "@/components/courses/CourseCard";
import { Button, EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { useOfferedCourses, useRegisteredCourses, useStudentProfile, useTerms } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { formatNumber, toNumber } from "@/lib/format";
import { findCurrentTerm, groupOfferedCourses } from "@/lib/termRegistration";
import { useAuth } from "@/context/AuthContext";
import { RequireRole } from "@/components/RequireRole";

type Tab = "registered" | "offered";

function CoursesScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("registered");

  const registered = useRegisteredCourses();
  const profile = useStudentProfile();
  const terms = useTerms();

  const first = registered.data?.[0];
  const academicTerm = first?.academicTerm;
  const academicYear = first?.academicYear;
  const disciplineId = profile.data?.disciplineId ?? profile.data?.discipline?.id ?? user?.disciplineId;

  // The current term. Registered: the student's own year and term. Not registered yet: all of the discipline.
  const termId = useMemo(() => findCurrentTerm(terms.data ?? [])?.id, [terms.data]);
  const offeredQuery = useMemo(
    () => (registered.isSuccess && disciplineId && termId ? { disciplineId, termId, academicTerm, academicYear, limit: 100 } : null),
    [registered.isSuccess, disciplineId, termId, academicTerm, academicYear]
  );
  const offered = useOfferedCourses(offeredQuery);
  const { refreshing, onRefresh } = useRefresh(registered, profile, terms, {
    refetch: async () => offeredQuery && offered.refetch(),
  });

  const registeredIds = useMemo(() => new Set((registered.data ?? []).map((c) => c.course.id)), [registered.data]);
  const notRegistered = useMemo(
    () => (offered.data ?? []).filter((c) => !registeredIds.has(c.course.id)),
    [offered.data, registeredIds]
  );

  const offeredGroups = useMemo(() => groupOfferedCourses(notRegistered), [notRegistered]);
  const failed = [registered, profile, terms].find((query) => query.isError);

  const totalCredits = (registered.data ?? []).reduce((sum, c) => sum + toNumber(c.course.credit), 0);

  return (
    <Screen
      edges={["top", "bottom"]}
      header={<ScreenHeader back title="Courses" subtitle={first ? `${first.term?.name ?? first.academicTerm} · ${first.academicYear}` : undefined} />}
      onRefresh={onRefresh}
      refreshing={refreshing}
      contentStyle={{ gap: 14 }}
    >
      <Segmented
        options={[
          { value: "registered", label: "Registered" },
          { value: "offered", label: "Offered" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "registered" ? (
        registered.isPending ? (
          <SkeletonList count={4} />
        ) : registered.isLoadingError ? (
          <ErrorState title="Couldn't load your courses" onRetry={() => void registered.refetch()} />
        ) : (registered.data ?? []).length === 0 ? (
          <EmptyState icon="book-outline" title="No registered courses" description="Courses you register for this term will appear here." />
        ) : (
          <>
            <Text variant="caption" muted>
              {registered.data?.length} courses · {formatNumber(totalCredits)} credits
            </Text>
            {registered.data?.map((item) => (
              <CourseCard
                key={item.id}
                code={item.course.courseCode}
                title={item.course.title}
                credit={item.course.credit}
                status={item.status}
                detail={(item.instructors ?? []).map((i) => i.name).join(", ") || undefined}
                onPress={() => router.push(`/courses/${item.id}` as never)}
              />
            ))}
          </>
        )
      ) : !offeredQuery ? (
        failed ? (
          <ErrorState title="Couldn't load offered courses" onRetry={onRefresh} />
        ) : registered.isPending || profile.isPending || terms.isPending ? (
          <SkeletonList count={3} />
        ) : (
          <EmptyState icon="school-outline" title="No current term" description="Offered courses show up when your university starts a new term." />
        )
      ) : offered.isPending ? (
        <SkeletonList count={4} />
      ) : offered.isError ? (
        <ErrorState title="Couldn't load offered courses" message={offered.error.message} onRetry={() => void offered.refetch()} />
      ) : offeredGroups.length === 0 ? (
        first ? (
          <EmptyState icon="checkmark-done-outline" title="Nothing else on offer" description="You are registered for every course offered to your discipline this term." />
        ) : (
          <EmptyState icon="school-outline" title="No offered courses yet" description="Your discipline has not offered courses for this term yet." />
        )
      ) : (
        <>
          {!first && <Button label="Register for this term" icon="create-outline" onPress={() => router.push("/term-registration" as never)} />}
          {offeredGroups.map(([label, courses]) => (
            <View key={label} style={{ gap: 10 }}>
              <Text variant="subheading">{label}</Text>
              {courses.map((item) => (
                <CourseCard
                  key={item.id}
                  code={item.course.courseCode}
                  title={item.course.title}
                  credit={item.course.credit}
                  status={item.status}
                  tag={item.isCompulsory ? "Compulsory" : undefined}
                />
              ))}
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

export default function CoursesScreenGuarded() {
  return (
    <RequireRole role="STUDENT">
      <CoursesScreen />
    </RequireRole>
  );
}
