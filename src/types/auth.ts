export type UserRole = "STUDENT" | "STAFF" | "TEACHER" | "SUPER_ADMIN";

/** The roles this app supports. */
export const APP_ROLES: UserRole[] = ["STUDENT", "TEACHER"];

/** Claims inside the access token (ku-ums-frontend/types/auth.types.ts). */
export interface StudentJwtPayload {
  id: string;
  uid: string;
  /** Student id (STUDENT tokens). */
  sid?: string;
  /** Teacher id (TEACHER tokens). */
  tid?: string;
  name: string;
  role: UserRole;
  email?: string;
  discipline?: string;
  disciplineId?: string;
  admissionSession?: string;
  exp?: number;
}

export interface LoginPayload {
  uid: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken?: string;
}

/** GET /user/user-data */
export interface UserData {
  id?: string;
  uid?: string;
  name: string;
  email?: string;
  phone?: string;
  role: UserRole;
  profileImage?: string | null;
  disciplineId?: string;
  isFirstPasswordChanged?: boolean;
  isEmailVerified?: boolean;
  /** Present for TEACHER accounts. */
  teacher?: { id: string; employeeOId?: string; disciplineId?: string } | null;
}
