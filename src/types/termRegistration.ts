export type TermStatus = "CANCELLED" | "COMPLETED" | "IN_PROGRESS" | "PLANNED" | "REGISTRATION_OPEN";

/** One item of GET /academic-term/all. */
export interface RegistrationTerm {
  id: string;
  name: string;
  academicSession: string;
  status?: TermStatus;
  isCurrent?: boolean;
  registrationStart?: string | null;
  registrationEnd?: string | null;
}

/** Body of POST /academic-term/term-registration (same as the web). */
export interface TermRegistrationPayload {
  studentId: string;
  academicTermId: string;
  academicSession: string;
  academicYear: string;
  academicRegTerm: string;
  /** Each id is an OFFERED course id (open courses only). */
  courses: { id: string }[];
}
