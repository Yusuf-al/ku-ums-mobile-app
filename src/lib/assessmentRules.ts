/**
 * Assessment constants and rules, mirrored from the web app
 * (ku-ums-frontend/lib/assesment.utils.ts) and the backend
 * (createCourseAssessmentSchema). Keep this file in step with the web.
 */

export type AssessmentType =
  | "CONTINUOUS_ASSESSMENT"
  | "ATTENDANCE"
  | "MIDTERM"
  | "FINAL_EXAM"
  | "QUIZ"
  | "ASSIGNMENT"
  | "PRESENTATION"
  | "LAB"
  | "VIVA"
  | "OTHER";

export type AssessmentSection = "SECTION_1" | "SECTION_2";
export type AssessmentStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export const ASSESSMENT_TYPES: { value: AssessmentType; label: string }[] = [
  { value: "CONTINUOUS_ASSESSMENT", label: "Continuous Assessment" },
  { value: "ATTENDANCE", label: "Attendance" },
  { value: "MIDTERM", label: "Midterm" },
  { value: "FINAL_EXAM", label: "Final Exam" },
  { value: "QUIZ", label: "Quiz" },
  { value: "ASSIGNMENT", label: "Assignment" },
  { value: "PRESENTATION", label: "Presentation" },
  { value: "LAB", label: "Lab" },
  { value: "VIVA", label: "Viva" },
  { value: "OTHER", label: "Other" },
];

/** Their marks are entered on the web's Create Result page, not as an assessment. */
export const isResultPageType = (type?: string | null) => type === "ATTENDANCE" || type === "FINAL_EXAM";

/** What a teacher may pick in the New Assessment form. */
export const CREATABLE_ASSESSMENT_TYPES = ASSESSMENT_TYPES.filter((type) => !isResultPageType(type.value));

export const ASSESSMENT_SECTIONS: { value: AssessmentSection; label: string }[] = [
  { value: "SECTION_1", label: "Section 1" },
  { value: "SECTION_2", label: "Section 2" },
];

export const ASSESSMENT_STATUSES: { value: AssessmentStatus; label: string }[] = [
  { value: "PLANNED", label: "Planned" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const SECTION_EXEMPT_TYPES: string[] = ["ATTENDANCE", "MIDTERM", "FINAL_EXAM"];

/** Attendance, midterm and final exam never belong to a section. */
export const isSectionExempt = (type?: string | null) => !!type && SECTION_EXEMPT_TYPES.includes(type);

/** "Section 1", "No section" (exempt) or "Section not set" (needs fixing). */
export function getSectionLabel(type?: string | null, section?: string | null): string {
  if (isSectionExempt(type)) return "No section";
  return ASSESSMENT_SECTIONS.find((item) => item.value === section)?.label ?? "Section not set";
}

export function getAssessmentTypeLabel(value?: string | null): string {
  if (!value) return "Unknown";
  return (
    ASSESSMENT_TYPES.find((type) => type.value === value)?.label ??
    value
      .toLowerCase()
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

export function getAssessmentStatusLabel(value?: string | null): string {
  return ASSESSMENT_STATUSES.find((status) => status.value === value)?.label ?? getAssessmentTypeLabel(value);
}

/** Quizzes are taken on the web only; the app lists them but never starts one. */
export const isQuizType = (type?: string | null) => type === "QUIZ";

export type SectionFilterValue = "ALL" | AssessmentSection | "NONE";

export const matchesSectionFilter = (assessment: { section?: string | null }, filter: SectionFilterValue) =>
  filter === "ALL" || (filter === "NONE" ? !assessment.section : assessment.section === filter);
