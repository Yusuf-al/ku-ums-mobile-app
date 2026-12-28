/** GET /student/my-profile */
export interface StudentProfile {
  studentId: string;
  admissionSession: string;
  admissionDate: string;
  status: string;
  disciplineId?: string;
  user: { name: string; email?: string; phone?: string; profileImage?: string | null };
  discipline: { id?: string; name: string; code?: string };
}
