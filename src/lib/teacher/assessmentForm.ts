import { z } from "zod";
import {
  ASSESSMENT_SECTIONS,
  ASSESSMENT_STATUSES,
  CREATABLE_ASSESSMENT_TYPES,
  isSectionExempt,
  type AssessmentSection,
  type AssessmentStatus,
  type AssessmentType,
} from "@/lib/assessmentRules";
import type { CreateAssessmentPayload } from "@/types/teacher";

/**
 * The New / Update Assessment form of the web app: name, type, status, max
 * marks, section and "students must attempt". Limits are the backend's
 * createCourseAssessmentSchema and resolveSection rules.
 */
export interface AssessmentFormValues {
  name: string;
  type: AssessmentType | null;
  status: AssessmentStatus;
  maxMarks: string;
  section: AssessmentSection | null;
  isRequired: boolean;
}

export const EMPTY_ASSESSMENT_FORM: AssessmentFormValues = {
  name: "",
  type: null,
  status: "PLANNED",
  maxMarks: "",
  section: null,
  isRequired: true,
};

export interface AssessmentFormContext {
  /** Names already used in this course (the database keeps them unique per course). Leave out the one being edited. */
  existingNames: string[];
  /** Types the teacher may pick; an old attendance / final exam assessment keeps its own type when edited. */
  allowedTypes?: AssessmentType[];
}

export type AssessmentFormErrors = Partial<Record<keyof AssessmentFormValues, string>>;

const twoDecimals = (n: number) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

const STATUS_VALUES = ASSESSMENT_STATUSES.map((s) => s.value) as [AssessmentStatus, ...AssessmentStatus[]];
const SECTION_VALUES = ASSESSMENT_SECTIONS.map((s) => s.value) as [AssessmentSection, ...AssessmentSection[]];
const ALL_CREATABLE = CREATABLE_ASSESSMENT_TYPES.map((t) => t.value);

function buildSchema(ctx: AssessmentFormContext) {
  const taken = new Set(ctx.existingNames.map((name) => name.trim()));
  const allowed = (ctx.allowedTypes ?? ALL_CREATABLE) as [AssessmentType, ...AssessmentType[]];

  return z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Assessment name must be at least 2 characters")
        .max(100, "Assessment name cannot exceed 100 characters")
        .refine((value) => !taken.has(value), "This course already has an assessment with this name"),
      type: z.enum(allowed, { error: "Select a type" }),
      status: z.enum(STATUS_VALUES),
      maxMarks: z
        .number({ error: "Enter the maximum marks" })
        .positive("Maximum marks must be greater than zero")
        .max(9999.99, "Maximum marks cannot exceed 9999.99")
        .refine(twoDecimals, "Use at most 2 decimal places"),
      section: z.enum(SECTION_VALUES).nullable(),
      isRequired: z.boolean(),
    })
    .superRefine((data, zctx) => {
      if (!isSectionExempt(data.type) && !data.section) {
        zctx.addIssue({ code: "custom", path: ["section"], message: "Select Section 1 or Section 2" });
      }
    });
}

const toNumber = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

export function validateAssessmentForm(
  values: AssessmentFormValues,
  ctx: AssessmentFormContext
): { ok: true; payload: CreateAssessmentPayload } | { ok: false; errors: AssessmentFormErrors } {
  const result = buildSchema(ctx).safeParse({ ...values, maxMarks: toNumber(values.maxMarks) });

  if (!result.success) {
    const errors: AssessmentFormErrors = {};
    result.error.issues.forEach((issue) => {
      const key = issue.path[0] as keyof AssessmentFormValues | undefined;
      if (key && !errors[key]) errors[key] = issue.message;
    });
    return { ok: false, errors };
  }

  const { data } = result;
  return {
    ok: true,
    payload: {
      name: data.name,
      type: data.type,
      status: data.status,
      maxMarks: data.maxMarks,
      // Midterm (and the other exempt types) never carry a section.
      section: isSectionExempt(data.type) ? null : data.section,
      isRequired: data.isRequired,
    },
  };
}

/** Form values for an existing assessment (edit screen). */
export function valuesFromAssessment(a: {
  name: string;
  type: string;
  status: string;
  maxMarks: number | string;
  section: AssessmentSection | null;
  isRequired: boolean;
}): AssessmentFormValues {
  return {
    name: a.name,
    type: a.type as AssessmentType,
    status: a.status as AssessmentStatus,
    maxMarks: String(Number(a.maxMarks)),
    section: a.section,
    isRequired: a.isRequired,
  };
}
