import type { StatusTone } from "@/theme/tokens";
import { getAssessmentTypeLabel } from "./assessmentRules";
import type { RegisteredCourse, MyAssessmentMark } from "@/types/course";
import type { StudentAssessment } from "@/types/assessment";

const normalizeStatus = (status: string) => status.trim().toUpperCase().replace(/[\s-]+/g, "_");

export const isActiveAssessment = (status: string) =>
  ["PLANNED", "IN_PROGRESS"].includes(normalizeStatus(status));

export const isCompletedAssessment = (status: string) => normalizeStatus(status) === "COMPLETED";

export const assessmentStatusTone = (status: string): StatusTone => {
  switch (normalizeStatus(status)) {
    case "IN_PROGRESS":
      return "info";
    case "COMPLETED":
      return "success";
    case "PLANNED":
      return "warning";
    case "CANCELLED":
      return "error";
    default:
      return "neutral";
  }
};

export const assessmentTypeLabel = getAssessmentTypeLabel;

/** Quiz start time when there is one, otherwise the teacher's display order. */
export function sortUpcoming(items: StudentAssessment[]): StudentAssessment[] {
  const startOf = (item: StudentAssessment) =>
    item.quiz?.startAt ? new Date(item.quiz.startAt).getTime() : Number.POSITIVE_INFINITY;
  return [...items].sort((a, b) => startOf(a) - startOf(b) || a.displayOrder - b.displayOrder);
}

/** assessmentId -> the student's own mark, from GET /academic-term/registered-courses. */
export function buildMarkIndex(courses: RegisteredCourse[]): Map<string, MyAssessmentMark> {
  const index = new Map<string, MyAssessmentMark>();
  courses.forEach((course) =>
    (course.assessmentComponents ?? []).forEach((component) => {
      if (component.myMark) index.set(component.id, component.myMark);
    })
  );
  return index;
}
