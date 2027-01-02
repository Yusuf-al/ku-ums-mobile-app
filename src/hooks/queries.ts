import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAverageAttendanceApi,
  getClassScheduleApi,
  getDailyAttendanceApi,
  getOfferedCoursesApi,
  getRegisteredCoursesApi,
  getStudentAssessmentsApi,
  getStudentProfileApi,
  type OfferedCoursesQuery,
} from "@/api/student.api";
import { getTermsApi, registerForTermApi } from "@/api/termRegistration.api";
import { paymentKeys } from "@/hooks/payment";
import { getMyExamRoutineApi } from "@/api/exam.api";
import { getMyCumulativeResultApi, getMyTermResultApi } from "@/api/results.api";

/** One place for every key, so invalidation can never drift from usage. */
export const queryKeys = {
  profile: ["student", "profile"] as const,
  registeredCourses: ["student", "registered-courses"] as const,
  classSchedule: ["student", "class-schedule"] as const,
  dailyAttendance: ["student", "daily-attendance"] as const,
  averageAttendance: ["student", "average-attendance"] as const,
  assessments: ["student", "assessments"] as const,
  offeredCourses: (query: OfferedCoursesQuery | null) => ["student", "offered-courses", query] as const,
  terms: ["student", "terms"] as const,
  examRoutine: ["student", "exam-routine"] as const,
  cumulativeResult: ["student", "results", "cumulative"] as const,
  termResult: (termId: string | null) => ["student", "results", "term", termId] as const,
};

export const useStudentProfile = () =>
  useQuery({ queryKey: queryKeys.profile, queryFn: ({ signal }) => getStudentProfileApi({ signal }) });

export const useRegisteredCourses = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: queryKeys.registeredCourses,
    queryFn: ({ signal }) => getRegisteredCoursesApi({ signal }),
    enabled,
  });

export const useClassSchedule = () =>
  useQuery({ queryKey: queryKeys.classSchedule, queryFn: ({ signal }) => getClassScheduleApi({ signal }) });

export const useDailyAttendance = () =>
  useQuery({
    queryKey: queryKeys.dailyAttendance,
    queryFn: ({ signal }) => getDailyAttendanceApi({ signal }),
  });

export const useAverageAttendance = () =>
  useQuery({
    queryKey: queryKeys.averageAttendance,
    queryFn: ({ signal }) => getAverageAttendanceApi({ signal }),
  });

export const useStudentAssessments = () =>
  useQuery({
    queryKey: queryKeys.assessments,
    queryFn: ({ signal }) => getStudentAssessmentsApi({ signal }),
  });

/** Disabled until the discipline, term and year are known. */
export const useOfferedCourses = (query: OfferedCoursesQuery | null) =>
  useQuery({
    queryKey: queryKeys.offeredCourses(query),
    queryFn: ({ signal }) => getOfferedCoursesApi(query as OfferedCoursesQuery, { signal }),
    enabled: query !== null,
  });

export const useCumulativeResult = () =>
  useQuery({
    queryKey: queryKeys.cumulativeResult,
    queryFn: ({ signal }) => getMyCumulativeResultApi({ signal }),
  });

/** Disabled until a term is picked. */
export const useTermResult = (termId: string | null) =>
  useQuery({
    queryKey: queryKeys.termResult(termId),
    queryFn: ({ signal }) => getMyTermResultApi(termId as string, { signal }),
    enabled: termId !== null,
  });

export const useExamRoutine = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: queryKeys.examRoutine, queryFn: ({ signal }) => getMyExamRoutineApi({ signal }), enabled });

export const useTerms = () =>
  useQuery({ queryKey: queryKeys.terms, queryFn: ({ signal }) => getTermsApi({ signal }) });

export const useTermRegistration = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: registerForTermApi,
    // Registering also creates the bill of the term
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.registeredCourses }),
        queryClient.invalidateQueries({ queryKey: paymentKeys.mine }),
      ]),
  });
};
