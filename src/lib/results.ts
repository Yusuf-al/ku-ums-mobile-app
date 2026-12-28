import { asArray, titleCase, toNumber, toNumberOrNull } from "./format";
import type { StatusTone } from "@/theme/tokens";
import type {
  AssessmentMark,
  CourseResult,
  CumulativeResult,
  RawCourseResult,
  RawCumulativeResult,
  RawTermResult,
  TermResult,
} from "@/types/result";

function normalizeCourse(raw: RawCourseResult): CourseResult {
  return {
    id: raw.id,
    courseCode: raw.courseCode,
    title: raw.title,
    credits: toNumber(raw.credits),
    finalExamMarks: toNumberOrNull(raw.finalExamMarks),
    attendanceMarks: toNumberOrNull(raw.attendanceMarks),
    totalMarks: toNumberOrNull(raw.totalMarks),
    gradePoint: toNumberOrNull(raw.gradePoint),
    letterGrade: raw.letterGrade ?? null,
    isFinalized: Boolean(raw.isFinalized),
    // The backend sorts them by displayOrder; keep that order.
    assessments: asArray<NonNullable<RawCourseResult["assessments"]>[number]>(raw.assessments).map(
      (item): AssessmentMark => ({
        id: item.id,
        name: item.name,
        type: item.type,
        section: item.section ?? null,
        maxMarks: toNumber(item.maxMarks),
        marksObtained: toNumberOrNull(item.marksObtained),
        remarks: item.remarks ?? null,
      })
    ),
  };
}

export function normalizeCumulative(raw: RawCumulativeResult | null | undefined): CumulativeResult | null {
  if (!raw) return null;
  return {
    cgpa: toNumberOrNull(raw.cumulativeGpa),
    creditsAttempted: toNumber(raw.totalCreditsAttempted),
    creditsEarned: toNumber(raw.totalCreditsEarned),
    standing: raw.academicStanding ?? "",
    terms: asArray<NonNullable<RawCumulativeResult["terms"]>[number]>(raw.terms).map((term) => ({
      termId: term.termId,
      termName: term.termName,
      termGpa: toNumberOrNull(term.termGpa),
      cumulativeGpa: toNumberOrNull(term.cumulativeGpa),
      creditsAttempted: toNumberOrNull(term.creditsAttempted),
      creditsEarned: toNumberOrNull(term.creditsEarned),
      publishedAt: term.resultPublishedAt ?? null,
    })),
  };
}

export function normalizeTermResult(raw: RawTermResult | null | undefined): TermResult | null {
  if (!raw?.term) return null;
  const summary = raw.summary ?? {};
  return {
    termId: raw.term.id,
    termName: raw.term.name,
    academicSession: raw.term.academicSession ?? null,
    termGpa: toNumberOrNull(summary.termGpa),
    cumulativeGpa: toNumberOrNull(summary.cumulativeGpa),
    creditsAttempted: toNumberOrNull(summary.creditsAttempted),
    creditsEarned: toNumberOrNull(summary.creditsEarned),
    publishedAt: summary.resultPublishedAt ?? null,
    courses: asArray<RawCourseResult>(raw.courses).map(normalizeCourse),
  };
}

/** "GOOD_STANDING" -> "Good Standing" (the web shows it the same way). */
export const standingLabel = (standing?: string | null) => (standing ? titleCase(standing) : "-");

/** Credits of a term's courses; used when the summary has no credits attempted. */
export const sumCredits = (courses: Pick<CourseResult, "credits">[]) =>
  courses.reduce((sum, course) => sum + course.credits, 0);

export function gradeTone(letter: string | null): StatusTone {
  if (!letter) return "neutral";
  const grade = letter.toUpperCase();
  if (grade.startsWith("A")) return "success";
  if (grade.startsWith("B")) return "info";
  if (grade.startsWith("C") || grade === "D") return "warning";
  return "error";
}

export const formatGpa = (value: number | null) => (value === null ? "-" : value.toFixed(2));
