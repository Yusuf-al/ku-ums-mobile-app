import type { AssessmentStatus } from "./assessment";

export interface Instructor {
  id: string;
  name: string;
  designation?: string;
  email?: string;
  profileImage?: string | null;
}

export interface MyAssessmentMark {
  marksObtained: number | string;
  remarks: string | null;
  evaluatedAt: string | null;
}

export interface RegisteredCourseSchedule {
  id?: string;
  day: string;
  startTime: string;
  endTime: string;
  classroom?: {
    roomNo: string;
    floorNo?: string | number;
    title?: string;
    academicBuilding?: { name: string; location?: string };
  };
}

export interface RegisteredCourseAssessment {
  id: string;
  name: string;
  maxMarks: number | string;
  type?: string;
  section?: string | null;
  status: AssessmentStatus | string;
  myMark: MyAssessmentMark | null;
}

/** GET /academic-term/registered-courses (one item per registered offering). */
export interface RegisteredCourse {
  id: string; // offeredCourseId
  academicTerm: string;
  academicYear: string;
  status: string;
  instructorIds?: string[];
  instructors?: Instructor[];
  course: { id: string; courseCode: string; title: string; credit: string | number };
  discipline?: { name: string; code: string };
  term?: {
    termNo: string | number;
    name: string;
    academicSession: string;
    year: string | number;
  };
  assessmentComponents?: RegisteredCourseAssessment[];
  classSchedules?: RegisteredCourseSchedule[];
}

/** GET /course/offer-courses/all (student view, filtered by discipline/term/year). */
export interface OfferedCourse {
  id: string;
  isCompulsory: boolean;
  status: string;
  academicTerm?: string;
  academicYear?: string;
  course: {
    id: string;
    courseCode: string;
    title: string;
    credit: string | number;
  };
}
