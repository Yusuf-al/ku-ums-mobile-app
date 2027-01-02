import { useMemo } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelClassApi,
  checkMarkedAttendanceApi,
  createAssessmentApi,
  deleteAssessmentApi,
  getTeacherAssessmentApi,
  getTeacherAssessmentsApi,
  saveAssessmentMarksApi,
  updateAssessmentApi,
  getAssignedCoursesApi,
  getFreeTimesApi,
  getAttendanceRosterApi,
  getTeacherProfileApi,
  getTeacherScheduleApi,
  markAttendanceApi,
  moveClassApi,
  restoreClassApi,
} from "@/api/teacher.api";
import { checkBodyFor } from "@/lib/teacher/attendance";
import type { ClassScheduleItem } from "@/types/schedule";
import type { CreateAssessmentPayload, MarkAttendancePayload, MarkInput, UpdateAssessmentPayload } from "@/types/teacher";

export const teacherKeys = {
  profile: ["teacher", "profile"] as const,
  schedule: ["teacher", "schedule"] as const,
  assigned: ["teacher", "assigned-courses"] as const,
  check: (scheduleId: string, dateKey: string) => ["teacher", "attendance-check", scheduleId, dateKey] as const,
  assessments: ["teacher", "assessments"] as const,
  assessment: (id: string) => ["teacher", "assessment", id] as const,
  roster: (offeredCourseId: string) => ["teacher", "roster", offeredCourseId] as const,
};

export const useTeacherProfile = () =>
  useQuery({ queryKey: teacherKeys.profile, queryFn: ({ signal }) => getTeacherProfileApi({ signal }) });

export const useTeacherSchedule = () =>
  useQuery({ queryKey: teacherKeys.schedule, queryFn: ({ signal }) => getTeacherScheduleApi({ signal }) });

export const useAssignedCourses = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: teacherKeys.assigned, queryFn: ({ signal }) => getAssignedCoursesApi({ signal }), enabled });

/**
 * Has attendance been submitted for each of these classes on `dateKey`?
 * One check per class (the backend has no "today's sessions" endpoint).
 * `marked` is undefined while loading or if the check failed.
 */
export function useAttendanceChecks(items: ClassScheduleItem[], dateKey: string) {
  const results = useQueries({
    queries: items.map((item) => ({
      queryKey: teacherKeys.check(item.id, dateKey),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        checkMarkedAttendanceApi(item.id, checkBodyFor(item, dateKey), { signal }),
      staleTime: 15_000,
      retry: 1,
    })),
  });

  const markedById = new Map<string, boolean | undefined>();
  items.forEach((item, i) => markedById.set(item.id, results[i]?.data?.alreadyMarked));

  return {
    markedById,
    results,
    isLoading: results.some((r) => r.isPending),
    isError: results.some((r) => r.isError),
    refetch: () => Promise.allSettled(results.map((r) => r.refetch())),
  };
}

export function useAttendanceCheck(item: ClassScheduleItem | undefined, dateKey: string) {
  return useQuery({
    queryKey: teacherKeys.check(item?.id ?? "", dateKey),
    queryFn: ({ signal }) => checkMarkedAttendanceApi(item!.id, checkBodyFor(item!, dateKey), { signal }),
    enabled: Boolean(item),
    staleTime: 0,
  });
}

export const useAttendanceRoster = (offeredCourseId: string) =>
  useQuery({
    queryKey: teacherKeys.roster(offeredCourseId),
    queryFn: ({ signal }) => getAttendanceRosterApi(offeredCourseId, { signal }),
    enabled: Boolean(offeredCourseId),
  });

export function useMarkAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MarkAttendancePayload) => markAttendanceApi(payload),
    retry: false, // a submission is final; never replay it automatically
    onSuccess: (_result, payload) => {
      qc.invalidateQueries({ queryKey: ["teacher", "attendance-check", payload.classScheduleId] });
      qc.invalidateQueries({ queryKey: teacherKeys.roster(payload.offeredCourseId) });
    },
  });
}

/** Always fresh: a room can be taken by somebody else at any moment. */
export const useFreeTimes = (classScheduleId: string, date: string, newDate: string | null) =>
  useQuery({
    queryKey: ["teacher", "free-times", classScheduleId, date, newDate] as const,
    queryFn: ({ signal }) => getFreeTimesApi(classScheduleId, date, newDate!, { signal }),
    enabled: newDate !== null,
    staleTime: 0,
  });

export type ClassChangeInput =
  | { action: "cancel"; note?: string }
  | { action: "move"; newDate: string; startTime: string; classroomId: string; note?: string }
  | { action: "restore" };

/** `date` is the date of the weekly class. */
export function useChangeClass(classScheduleId: string, date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ClassChangeInput) => {
      if (input.action === "cancel") return cancelClassApi(classScheduleId, date, { note: input.note });
      if (input.action === "restore") return restoreClassApi(classScheduleId, date);
      const { action: _action, ...body } = input;
      return moveClassApi(classScheduleId, date, body);
    },
    retry: false,
    // Also after a refusal: then the screen was out of date
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: teacherKeys.schedule }),
        qc.invalidateQueries({ queryKey: ["teacher", "free-times"] }),
        qc.invalidateQueries({ queryKey: ["teacher", "attendance-check", classScheduleId] }),
      ]),
  });
}

export const useTeacherAssessments = () =>
  useQuery({ queryKey: teacherKeys.assessments, queryFn: ({ signal }) => getTeacherAssessmentsApi({ signal }) });

export const useTeacherAssessment = (assessmentId: string) =>
  useQuery({
    queryKey: teacherKeys.assessment(assessmentId),
    queryFn: ({ signal }) => getTeacherAssessmentApi(assessmentId, { signal }),
    enabled: !!assessmentId,
  });

/** Every assessment query: lists, the course summaries and the open detail. */
function useRefreshAssessments() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: teacherKeys.assigned });
    void qc.invalidateQueries({ queryKey: teacherKeys.assessments });
    void qc.invalidateQueries({ queryKey: ["teacher", "assessment"] });
    // Students see the change in their own lists the next time they open them.
  };
}

export function useCreateAssessment() {
  const refreshAssessments = useRefreshAssessments();
  return useMutation({
    mutationFn: (v: { offeredCourseId: string; payload: CreateAssessmentPayload }) =>
      createAssessmentApi(v.offeredCourseId, v.payload),
    retry: false,
    onSuccess: refreshAssessments,
  });
}

export function useUpdateAssessment() {
  const refreshAssessments = useRefreshAssessments();
  return useMutation({
    mutationFn: (v: { assessmentId: string; payload: UpdateAssessmentPayload }) =>
      updateAssessmentApi(v.assessmentId, v.payload),
    retry: false,
    onSuccess: refreshAssessments,
  });
}

export function useSaveMarks(assessmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (marks: MarkInput[]) => saveAssessmentMarksApi(assessmentId, marks),
    retry: false,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: teacherKeys.assessment(assessmentId) });
      void qc.invalidateQueries({ queryKey: teacherKeys.assessments });
    },
  });
}

export function useDeleteAssessment() {
  const refreshAssessments = useRefreshAssessments();
  return useMutation({
    mutationFn: (assessmentId: string) => deleteAssessmentApi(assessmentId),
    retry: false,
    onSuccess: refreshAssessments,
  });
}

/** Assigned courses that are still being taught, newest term first. */
export function useActiveAssignedCourses() {
  const query = useAssignedCourses();
  const data = useMemo(
    () => (query.data ?? []).filter((c) => !["COMPLETED", "CANCELLED"].includes(c.status.toUpperCase())),
    [query.data]
  );
  return { ...query, data };
}
