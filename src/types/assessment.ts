import type { AssessmentType } from "@/lib/assessmentRules";
export type { AssessmentSection, AssessmentStatus, AssessmentType } from "@/lib/assessmentRules";

/** GET /student/my-assessments */
export interface StudentAssessment {
  id: string;
  offeredCourseId: string;
  name: string;
  type: AssessmentType | string;
  maxMarks: number | string;
  section: string | null; // null for midterm (and legacy attendance / final exam)
  isRequired: boolean;
  displayOrder: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  /** Quizzes are taken on the web only; the schedule is shown for information. */
  quiz?: { id: string; startAt: string; endAt: string } | null;
  offeredCourse: {
    id: string;
    course: { courseCode: string; title: string };
  };
}
