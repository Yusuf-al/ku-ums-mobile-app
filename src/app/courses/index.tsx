import { useMemo, useState } from "react";
import { router } from "expo-router";
import { CourseCard } from "@/components/courses/CourseCard";
import { EmptyState, ErrorState, Screen, ScreenHeader, Segmented, SkeletonList, Text } from "@/components/ui";
import { useOfferedCourses, useRegisteredCourses, useStudentProfile } from "@/hooks/queries";
import { useRefresh } from "@/hooks/useRefresh";
import { formatNumber, toNumber } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { RequireRole } from "@/components/RequireRole";

type Tab = "registered" | "offered";

function CoursesScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("registered");

  const registered = useRegisteredCourses();
  const profile = useStudentProfile();

  const first = registered.data?.[0];
  const academicTerm = first?.academicTerm;
  const academicYear = first?.academicYear;
  const disciplineId = profile.data?.disciplineId ?? profile.data?.discipline?.id ?? user?.disciplineId;

  // Same filters the web term-registration page sends. Disabled until all three are known.
  const offeredQuery = useMemo(
    () =>
      disciplineId && academicTerm && academicYear ? { disciplineId, academicTerm, academicYear } : null,
    [disciplineId, academicTerm, academicYear]
  );
  const offered = useOfferedCourses(offeredQuery);
  const { refreshing, onRefresh } = useRefresh(registered, offered);

  const registeredIds = useMemo(() => new Set((registered.data ?? []).map((c) => c.course.id)), [registered.data]);
  const notRegistered = useMemo(
    () => (offered.data ?? []).filter((c) => !registeredIds.has(c.course.id)),
    [offered.data, registeredIds]
  );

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
        ) : registered.isError ? (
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
        registered.isPending || profile.isPending ? (
          <SkeletonList count={3} />
        ) : (
          <EmptyState icon="school-outline" title="Offered courses unavailable" description="Offered courses show up once you are registered for a term." />
        )
      ) : offered.isPending ? (
        <SkeletonList count={4} />
      ) : offered.isError ? (
        <ErrorState title="Couldn't load offered courses" message={offered.error.message} onRetry={() => void offered.refetch()} />
      ) : notRegistered.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title="Nothing else on offer" description="You are registered for every course offered to your discipline this term." />
      ) : (
        <>
          <Text variant="caption" muted>
            Course registration is done on the web portal.
          </Text>
          {notRegistered.map((item) => (
            <CourseCard
              key={item.id}
              code={item.course.courseCode}
              title={item.course.title}
              credit={item.course.credit}
              status={item.status}
              tag={item.isCompulsory ? "Compulsory" : undefined}
            />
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
