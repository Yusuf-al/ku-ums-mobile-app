import { ATTENDANCE_THRESHOLDS, type StatusTone } from "@/theme/tokens";
import { dateKey, isoToCalDate, type CalDate, type ZonedNow } from "@/lib/datetime";
import type { CourseAttendance, DailyAttendance } from "@/types/attendance";

export type AttendanceLevel = "LOW" | "WARNING" | "GOOD";

export const getAttendanceLevel = (percentage: number): AttendanceLevel => {
  if (percentage < ATTENDANCE_THRESHOLDS.low) return "LOW";
  if (percentage <= ATTENDANCE_THRESHOLDS.good) return "WARNING";
  return "GOOD";
};

export const LEVEL_META: Record<AttendanceLevel, { tone: StatusTone; label: string }> = {
  LOW: { tone: "error", label: "Low attendance" },
  WARNING: { tone: "warning", label: "Needs attention" },
  GOOD: { tone: "success", label: "Good attendance" },
};

const normalize = (code: string) => code.replace(/\s+/g, "").toUpperCase();

/** Lookup by course code so "CSE 1103" matches "CSE1103". */
export const buildAttendanceMap = (courses: CourseAttendance[] = []) =>
  new Map(courses.map((course) => [normalize(course.courseCode), course]));

export const findCourseAttendance = (
  map: Map<string, CourseAttendance>,
  courseCode: string
) => map.get(normalize(courseCode));

export const attendanceTone = (status: string): StatusTone => {
  switch (status.toUpperCase()) {
    case "PRESENT":
      return "success";
    case "ABSENT":
      return "error";
    case "LATE":
    case "LEAVE":
      return "warning";
    default:
      return "neutral";
  }
};

/**
 * Attendance for one specific class on one specific date.
 * Keyed by class schedule id + calendar date (Asia/Dhaka).
 */
export type SessionLookup = Map<string, string>;

const sessionKey = (scheduleId: string, key: string) => `${scheduleId}|${key}`;

export function buildSessionLookup(records: DailyAttendance[] = []): SessionLookup {
  const lookup: SessionLookup = new Map();
  records.forEach((record) => {
    const date = isoToCalDate(record.classSession.sessionDate);
    if (!date) return;
    lookup.set(
      sessionKey(record.classSession.classSchedule.id, dateKey(date)),
      record.status.toUpperCase()
    );
  });
  return lookup;
}

export const NOT_MARKED = "NOT_MARKED";

/**
 * PRESENT / ABSENT / LATE ... when the teacher marked it, NOT_MARKED for a
 * class today or earlier with no record, and null for dates still to come.
 */
export function sessionStatusFor(
  lookup: SessionLookup,
  scheduleId: string,
  date: CalDate,
  now: ZonedNow
): string | null {
  const key = dateKey(date);
  const marked = lookup.get(sessionKey(scheduleId, key));
  if (marked) return marked;
  return key > now.dateKey ? null : NOT_MARKED;
}

export const sessionStatusLabel = (status: string) =>
  status === NOT_MARKED ? "Not marked yet" : status.charAt(0) + status.slice(1).toLowerCase();

export const sessionStatusTone = (status: string): StatusTone =>
  status === NOT_MARKED ? "neutral" : attendanceTone(status);
