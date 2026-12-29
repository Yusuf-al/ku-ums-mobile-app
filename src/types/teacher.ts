import type { AssessmentSection, AssessmentStatus, AssessmentType } from "./assessment";

/** GET /teacher/my-profile */
export interface TeacherProfile {
  id: string;
  employeeOId?: string;
  designation?: string | null;
  officeLocation?: string | null;
  user: { name: string; email?: string; phone?: string; profileImage?: string | null; isEmailVerified?: boolean };
  discipline: { name: string; code?: string };
  school?: { name: string };
}

export interface AssignedAssessment {
  id?: string;
  name: string;
  type: AssessmentType | string;
  maxMarks: number | string;
  section?: AssessmentSection | null;
  status: AssessmentStatus | string;
}

/** GET /teacher/assigned-courses: one item per offered course the teacher instructs. */
export interface AssignedCourse {
  id: string; // offeredCourseId
  status: string;
  isCompulsory?: boolean;
  course: { id: string; courseCode: string; title: string; credit: string | number };
  discipline?: { id: string; name: string; code?: string };
  term?: { id: string; name: string; year: string | number; academicSession: string; isCurrent?: boolean };
  chatGroup?: { id: string } | null;
  assessmentComponents?: AssignedAssessment[];
  enrolledStudentsCount: number;
}

/* ------------------------------- attendance ------------------------------- */

export type MarkStatus = "PRESENT" | "ABSENT";
export type SessionStatus = MarkStatus | "NOT_MARKED";

/** POST /attendance/check-marked/:classScheduleId body. */
export interface CheckMarkedBody {
  courseId: string;
  /** YYYY-MM-DD in Asia/Dhaka. */
  sessionDate: string;
  startTime: string;
  endTime: string;
}

export interface CheckMarkedResponse {
  alreadyMarked: boolean;
  message: string;
  session: { id: string; sessionDate: string; startTime: string; endTime: string } | null;
  students: { attendanceId: string; status: SessionStatus; student: { id: string; studentId: string } }[];
}

/** One enrolled student from GET /attendance/:offeredCourseId/students. */
export interface RosterStudent {
  /** Internal student id: the value the mark endpoint expects. */
  studentId: string;
  /** Roll / registration number shown to people. */
  studentCode: string;
  name: string;
  totalConductedLectures: number;
  totalPresent: number;
  totalAbsent: number;
  attendancePercentage: number;
}

export interface AttendanceRoster {
  offeredCourse: { id: string; courseCode: string; courseTitle: string; academicTerm?: string; academicYear?: string };
  summary: { totalStudents: number; averageAttendancePercentage: number };
  students: RosterStudent[];
}

export interface MarkAttendancePayload {
  offeredCourseId: string;
  /** Always sent: a course can have several classes in one day. */
  classScheduleId: string;
  attendances: { studentId: string; status: MarkStatus; remarks?: string | null }[];
}

export interface MarkAttendanceResult {
  sessionId: string;
  sessionDate: string;
  classScheduleId: string;
  markedCount: number;
  summary: Record<string, number>;
}

/* ------------------------------- assessments ------------------------------ */

/**
 * POST /teacher/create-ca/:offeredCourseId, PATCH /course-assessment/assessment/:id
 * Same fields as the web New Assessment / Update Assessment dialogs.
 */
export interface CreateAssessmentPayload {
  name: string;
  type: AssessmentType;
  maxMarks: number;
  /** null for midterm; Section 1 or 2 for every other type. */
  section: AssessmentSection | null;
  isRequired: boolean;
  status: AssessmentStatus;
}

export type UpdateAssessmentPayload = CreateAssessmentPayload;

export interface CreatedAssessment {
  id: string;
  offeredCourseId: string;
  name: string;
  type: string;
  maxMarks: number | string;
  section: AssessmentSection | null;
  isRequired: boolean;
  status: string;
}

/** GET /course-assessment/assessment/all: the teacher's assessments across their courses. */
export interface TeacherAssessment {
  id: string;
  name: string;
  type: AssessmentType | string;
  section: AssessmentSection | null;
  maxMarks: number | string;
  status: AssessmentStatus | string;
  offeredCourseId: string;
  offeredCourse?: {
    academicTerm?: string;
    academicYear?: string;
    discipline?: { name: string; code?: string };
    course?: { title: string; courseCode: string };
  };
}

/** GET /course-assessment/assessment/:id */
export interface TeacherAssessmentDetail {
  assessment: {
    id: string;
    offeredCourseId: string;
    name: string;
    type: AssessmentType | string;
    section: AssessmentSection | null;
    maxMarks: number | string;
    isRequired: boolean;
    status: AssessmentStatus | string;
    displayOrder?: number;
    quiz?: { id: string } | null;
  };
  offeredCourse: { id: string; course: { title: string; courseCode: string; credit?: string | number } };
  students: AssessmentStudent[];
}

/** One row of GET /course-assessment/assessment/:id `students` (same as the web AssessmentStudent). */
export interface AssessmentStudent {
  studentId: string;
  name: string;
  uid: string;
  isFinalized: boolean;
  markId?: string | null;
  marksObtained: number | string | null;
  remarks?: string | null;
}

/** Body of PUT /course-assessment/assessment/:id/marks. Only edited students are sent; null clears a value. */
export interface MarkInput {
  studentId: string;
  marksObtained: number | null;
  remarks: string | null;
}
