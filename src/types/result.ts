/**
 * Contract of the student result endpoints (ku-ums-backend termResult module,
 * the same ones the web "Results & Grades" page uses):
 *   GET /term-results/my/cumulative
 *   GET /term-results/my/terms/:termId?includeAssessments=true
 * Decimal columns may arrive as strings, so every number is normalised.
 */
type Numeric = number | string | null | undefined;

export interface RawAssessmentMark {
  id: string;
  name: string;
  type: string;
  maxMarks: Numeric;
  section?: string | null;
  isRequired?: boolean;
  displayOrder?: number;
  marksObtained?: Numeric;
  remarks?: string | null;
}

export interface RawCourseResult {
  id: string;
  courseCode: string;
  title: string;
  credits: Numeric;
  finalExamMarks?: Numeric; // out of 60
  attendanceMarks?: Numeric; // out of 10
  totalMarks?: Numeric;
  gradePoint?: Numeric;
  letterGrade?: string | null;
  creditsEarned?: Numeric;
  isFinalized?: boolean;
  assessments?: RawAssessmentMark[];
}

export interface RawTermResult {
  status?: "DRAFT" | "PUBLISHED";
  isProvisional?: boolean;
  term: { id: string; name: string; year?: string; termNo?: string; academicSession?: string };
  courses?: RawCourseResult[];
  summary?: {
    termGpa?: Numeric;
    cumulativeGpa?: Numeric;
    creditsAttempted?: Numeric;
    creditsEarned?: Numeric;
    resultPublishedAt?: string | null;
  };
}

export interface RawTermHistoryItem {
  termId: string;
  termName: string;
  year?: string;
  termNo?: string;
  termGpa?: Numeric;
  cumulativeGpa?: Numeric;
  creditsAttempted?: Numeric;
  creditsEarned?: Numeric;
  resultPublishedAt?: string | null;
}

export interface RawCumulativeResult {
  cumulativeGpa?: Numeric;
  totalCreditsAttempted?: Numeric;
  totalCreditsEarned?: Numeric;
  academicStanding?: string | null;
  terms?: RawTermHistoryItem[];
}

/* ---------- normalised model used by the UI ---------- */

export interface AssessmentMark {
  id: string;
  name: string;
  type: string;
  section: string | null;
  maxMarks: number;
  marksObtained: number | null;
  remarks: string | null;
}

export interface CourseResult {
  id: string;
  courseCode: string;
  title: string;
  credits: number;
  finalExamMarks: number | null;
  attendanceMarks: number | null;
  totalMarks: number | null;
  gradePoint: number | null;
  letterGrade: string | null;
  isFinalized: boolean;
  assessments: AssessmentMark[];
}

export interface TermHistoryItem {
  termId: string;
  termName: string;
  termGpa: number | null;
  cumulativeGpa: number | null;
  creditsAttempted: number | null;
  creditsEarned: number | null;
  publishedAt: string | null;
}

export interface CumulativeResult {
  cgpa: number | null;
  creditsAttempted: number;
  creditsEarned: number;
  standing: string;
  /** Oldest to newest, as the backend sends it. */
  terms: TermHistoryItem[];
}

export interface TermResult {
  termId: string;
  termName: string;
  academicSession: string | null;
  termGpa: number | null;
  cumulativeGpa: number | null;
  creditsAttempted: number | null;
  creditsEarned: number | null;
  publishedAt: string | null;
  courses: CourseResult[];
}

/** Marks the final exam and attendance carry, from the web (types/termResult.types.ts). */
export const RESULT_WEIGHTS = { FINAL_EXAM: 60, ATTENDANCE: 10 } as const;
