import { requestData } from "@/lib/http";
import { asArray } from "@/lib/format";
import type { StudentProfile } from "@/types/student";
import type { OfferedCourse, RegisteredCourse } from "@/types/course";
import type { ClassScheduleItem } from "@/types/schedule";
import type { StudentAssessment } from "@/types/assessment";
import type { AverageAttendance, DailyAttendance } from "@/types/attendance";

type Opts = { signal?: AbortSignal };

export const getStudentProfileApi = ({ signal }: Opts = {}) =>
  requestData<StudentProfile>("/student/my-profile", { signal });

/** The API may answer with a message instead of a list when nothing exists. */
export const getRegisteredCoursesApi = async ({ signal }: Opts = {}) =>
  asArray<RegisteredCourse>(
    await requestData<unknown>("/academic-term/registered-courses", { signal })
  );

export const getClassScheduleApi = async ({ signal }: Opts = {}) =>
  asArray<ClassScheduleItem>(
    await requestData<unknown>("/class-schedule/student/my-class-schedule", { signal })
  );

export const getStudentAssessmentsApi = async ({ signal }: Opts = {}) =>
  asArray<StudentAssessment>(await requestData<unknown>("/student/my-assessments", { signal }));

export const getDailyAttendanceApi = async ({ signal }: Opts = {}) =>
  asArray<DailyAttendance>(await requestData<unknown>("/attendance/daily-attendance", { signal }));

export const getAverageAttendanceApi = ({ signal }: Opts = {}) =>
  requestData<AverageAttendance>("/attendance/average-attendance", { signal });

export interface OfferedCoursesQuery {
  disciplineId: string;
  /** Without these two: every year and term of the discipline. */
  academicTerm?: string;
  academicYear?: string;
  /** Term registration also filters by the current term and asks for the whole list (the API returns 10 by default). */
  termId?: string;
  limit?: number;
}

/** Same filters the web term-registration page sends. */
export const getOfferedCoursesApi = async (query: OfferedCoursesQuery, { signal }: Opts = {}) =>
  asArray<OfferedCourse>(
    await requestData<unknown>("/course/offer-courses/all", { query: { ...query }, signal })
  );
