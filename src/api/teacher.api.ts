import { requestData } from "@/lib/http";
import { asArray } from "@/lib/format";
import type { ClassChangeResult, ClassScheduleItem, FreeTimes } from "@/types/schedule";
import type {
  AssignedCourse,
  AttendanceRoster,
  CheckMarkedBody,
  CheckMarkedResponse,
  CreateAssessmentPayload,
  CreatedAssessment,
  TeacherAssessment,
  TeacherAssessmentDetail,
  UpdateAssessmentPayload,
  MarkAttendancePayload,
  MarkInput,
  MarkAttendanceResult,
  TeacherProfile,
} from "@/types/teacher";

type Opts = { signal?: AbortSignal };

export const getTeacherProfileApi = ({ signal }: Opts = {}) =>
  requestData<TeacherProfile>("/teacher/my-profile", { signal });

/** Same row shape as the student timetable. */
export const getTeacherScheduleApi = async ({ signal }: Opts = {}) =>
  asArray<ClassScheduleItem>(await requestData<unknown>("/class-schedule/teacher/my-class-schedule", { signal }));

export const getAssignedCoursesApi = async ({ signal }: Opts = {}) =>
  asArray<AssignedCourse>(await requestData<unknown>("/teacher/assigned-courses", { signal }));

/** POST (not GET) by backend design; it only reads. */
export const checkMarkedAttendanceApi = (classScheduleId: string, body: CheckMarkedBody, { signal }: Opts = {}) =>
  requestData<CheckMarkedResponse>(`/attendance/check-marked/${classScheduleId}`, { method: "POST", body, signal });

export const getAttendanceRosterApi = (offeredCourseId: string, { signal }: Opts = {}) =>
  requestData<AttendanceRoster>(`/attendance/${offeredCourseId}/students`, { signal });

export const markAttendanceApi = (payload: MarkAttendancePayload) =>
  requestData<MarkAttendanceResult>("/attendance/mark", { method: "POST", body: payload });

export const createAssessmentApi = (offeredCourseId: string, payload: CreateAssessmentPayload) =>
  requestData<CreatedAssessment>(`/teacher/create-ca/${offeredCourseId}`, { method: "POST", body: payload });

export const getTeacherAssessmentsApi = async ({ signal }: Opts = {}) =>
  asArray<TeacherAssessment>(await requestData<unknown>("/course-assessment/assessment/all", { signal }));

export const getTeacherAssessmentApi = (assessmentId: string, { signal }: Opts = {}) =>
  requestData<TeacherAssessmentDetail>(`/course-assessment/assessment/${assessmentId}`, { signal });

/** Only the assessment's creator may change it, and not once the course results are finalised. */
export const updateAssessmentApi = (assessmentId: string, payload: UpdateAssessmentPayload) =>
  requestData<CreatedAssessment>(`/course-assessment/assessment/${assessmentId}`, { method: "PATCH", body: payload });

/** Also deletes the marks entered for it. */
export const deleteAssessmentApi = (assessmentId: string) =>
  requestData<unknown>(`/course-assessment/assessment/${assessmentId}`, { method: "DELETE" });

/** Same call as the web marks table: PUT, only the edited students. */
export const saveAssessmentMarksApi = (assessmentId: string, marks: MarkInput[]) =>
  requestData<unknown>(`/course-assessment/assessment/${assessmentId}/marks`, { method: "PUT", body: { marks } });

const classDateUrl = (classScheduleId: string, date: string) => `/class-schedule/${classScheduleId}/dates/${date}`;

/** Times on `newDate` when the teachers, the students and a room are free. */
export const getFreeTimesApi = (classScheduleId: string, date: string, newDate: string, { signal }: Opts = {}) =>
  requestData<FreeTimes>(`${classDateUrl(classScheduleId, date)}/free-times`, { query: { newDate }, signal });

/** `date` is always the date of the weekly class, also when it was already moved. */
export const cancelClassApi = (classScheduleId: string, date: string, body: { note?: string }) =>
  requestData<ClassChangeResult>(`${classDateUrl(classScheduleId, date)}/cancel`, { method: "POST", body });

export const moveClassApi = (
  classScheduleId: string,
  date: string,
  body: { newDate: string; startTime: string; classroomId: string; note?: string }
) => requestData<ClassChangeResult>(`${classDateUrl(classScheduleId, date)}/move`, { method: "POST", body });

export const restoreClassApi = (classScheduleId: string, date: string) =>
  requestData<ClassChangeResult>(`${classDateUrl(classScheduleId, date)}/restore`, { method: "POST", body: {} });
