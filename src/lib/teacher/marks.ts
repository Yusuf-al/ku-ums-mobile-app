import { isSectionExempt } from "@/lib/assessmentRules";
import type { AssessmentStudent, MarkInput } from "@/types/teacher";

/**
 * Marks entry, as in the web teacher portal (student-marks-table.tsx):
 * editable only while the assessment is IN_PROGRESS and the student's result
 * is not finalized, empty = no mark, 0..max, only edited rows are sent.
 */

/** Share of the final result that all assessments together make up (web WEIGHTS.ASSESSMENT). */
export const ASSESSMENT_WEIGHT = 30;
export const REMARKS_MAX_LENGTH = 500;

export const LOCK_MESSAGES: Record<string, string> = {
  PLANNED: "This assessment is still planned. Marks can only be entered once its status is In Progress.",
  COMPLETED: "This assessment is completed. Marks and remarks can no longer be changed.",
  CANCELLED: "This assessment is cancelled. Marks and remarks cannot be changed.",
};

export interface MarkRow {
  marks: string;
  remarks: string;
}

export type MarkRows = Record<string, MarkRow>;

export const isMarksEditable = (status: string | null | undefined) => status?.toUpperCase() === "IN_PROGRESS";

export const lockMessage = (status: string | null | undefined) =>
  LOCK_MESSAGES[(status ?? "").toUpperCase()] ?? "Marks can only be entered while the assessment is In Progress.";

/** Whether marks are scaled into the 30-mark assessment share (everything except attendance, midterm, final exam). */
export const isScaled = (type: string | null | undefined) => !isSectionExempt(type);

/** Server values -> input values */
export function toRow(student: Pick<AssessmentStudent, "marksObtained" | "remarks">): MarkRow {
  const raw = student.marksObtained;
  const parsed = raw === null || raw === undefined || raw === "" ? null : Number(raw);
  return {
    marks: parsed === null || !Number.isFinite(parsed) ? "" : String(parsed),
    remarks: student.remarks ?? "",
  };
}

export const toRows = (students: AssessmentStudent[]): MarkRows =>
  Object.fromEntries(students.map((s) => [s.studentId, toRow(s)]));

/** Accept "12", "12.5" and "12,5" (some keyboards); keeps at most two decimals like the stored marks. */
export function sanitizeMarksInput(text: string): string {
  const cleaned = text.replace(",", ".").replace(/[^0-9.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  if (rest.length === 0) return whole;
  return `${whole}.${rest.join("").slice(0, 2)}`;
}

/** Error message for a marks input; empty is allowed (no mark). */
export function marksError(value: string, maxMarks: number): string | null {
  if (value === "") return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) return "Invalid marks";
  if (number > maxMarks) return `Max ${maxMarks}`;
  return null;
}

/** Scaled share out of 30, "-" when there is nothing valid to show. */
export function scaledMarks(value: string, maxMarks: number): string {
  if (value === "" || marksError(value, maxMarks) || maxMarks <= 0) return "-";
  return ((Number(value) * ASSESSMENT_WEIGHT) / maxMarks).toFixed(2);
}

export const canEditStudent = (editable: boolean, student: Pick<AssessmentStudent, "isFinalized">) =>
  editable && !student.isFinalized;

/** Students whose marks or remarks differ from the saved values. */
export function changedStudents(students: AssessmentStudent[], rows: MarkRows, editable: boolean): AssessmentStudent[] {
  return students.filter((student) => {
    if (!canEditStudent(editable, student)) return false;
    const initial = toRow(student);
    const current = rows[student.studentId] ?? initial;
    return current.marks !== initial.marks || current.remarks !== initial.remarks;
  });
}

export const hasMarkErrors = (students: AssessmentStudent[], rows: MarkRows, maxMarks: number) =>
  students.some((s) => marksError(rows[s.studentId]?.marks ?? "", maxMarks) !== null);

/** PUT body: edited students only; "" clears a mark, an empty remark clears the remark. */
export function buildMarksPayload(changed: AssessmentStudent[], rows: MarkRows): MarkInput[] {
  return changed.map((student) => {
    const row = rows[student.studentId] ?? toRow(student);
    return {
      studentId: student.studentId,
      marksObtained: row.marks === "" ? null : Number(row.marks),
      remarks: row.remarks.trim() || null,
    };
  });
}

export const marksSavedCount = (students: AssessmentStudent[]) =>
  students.filter((s) => s.marksObtained !== null && s.marksObtained !== undefined).length;
