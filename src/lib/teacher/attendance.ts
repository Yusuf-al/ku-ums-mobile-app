import type { StatusTone } from "@/theme/tokens";
import { dateKey, toMinutes, type ZonedNow } from "@/lib/datetime";
import { classesOnDate, takesPlace, type ClassOccurrence } from "@/lib/schedule";
import type { ClassScheduleItem } from "@/types/schedule";
import type { AttendanceRoster, CheckMarkedResponse, MarkAttendancePayload, MarkStatus, SessionStatus } from "@/types/teacher";

/** Offerings that are over (or cancelled) are left out of the teaching views. */
export const isActiveOffering = (status?: string) => !["COMPLETED", "CANCELLED"].includes((status ?? "").toUpperCase());

export const activeSchedules = (items: ClassScheduleItem[]) =>
  items.filter((item) => isActiveOffering(item.offeredCourse.status));

const NO_INSTRUCTORS = new Map<string, string[]>();

/** The weekly classes that really take place today, with the ones moved to today. */
export const schedulesHeldToday = (items: ClassScheduleItem[], now: ZonedNow) =>
  items.filter((item) => classesOnDate([item], now, now, NO_INSTRUCTORS).some(takesPlace));

/** Cancel, move and put back work until the class is over or its attendance is taken. */
export function canChangeClass(item: ClassOccurrence, now: ZonedNow, task: TaskState | null): boolean {
  const change = item.change; // a moved class counts at its new time
  const movedAway = item.notice === "MOVED_AWAY";
  const key = movedAway ? (change?.newDate ?? "") : dateKey(item.date);
  const end = movedAway ? (toMinutes(change?.newEndTime) ?? 0) : item.endMinutes;
  return task !== "TAKEN" && (key > now.dateKey || (key === now.dateKey && end > now.minutes));
}

/**
 * TAKEN       attendance has been submitted for today's class
 * PENDING     not taken, and the class has not started yet
 * DUE         not taken, and the class is in progress (take it now)
 * NOT_TAKEN   not taken, and the class has already ended ("Class not taken")
 * UNKNOWN     the check has not finished (or failed)
 */
export type TaskState = "TAKEN" | "PENDING" | "DUE" | "NOT_TAKEN" | "UNKNOWN";

export function taskState(occurrence: Pick<ClassOccurrence, "state">, marked: boolean | undefined): TaskState {
  if (marked === undefined) return "UNKNOWN";
  if (marked) return "TAKEN";
  if (occurrence.state === "ended") return "NOT_TAKEN";
  if (occurrence.state === "ongoing") return "DUE";
  return "PENDING";
}

export const TASK_META: Record<TaskState, { label: string; tone: StatusTone }> = {
  TAKEN: { label: "Attendance taken", tone: "success" },
  PENDING: { label: "Pending", tone: "info" },
  DUE: { label: "Take attendance now", tone: "warning" },
  NOT_TAKEN: { label: "Class not taken", tone: "error" },
  UNKNOWN: { label: "Checking…", tone: "neutral" },
};

export type MarkMap = Record<string, MarkStatus | undefined>;

export function countMarks(roster: AttendanceRoster | undefined, marks: MarkMap) {
  const students = roster?.students ?? [];
  const present = students.filter((s) => marks[s.studentId] === "PRESENT").length;
  const absent = students.filter((s) => marks[s.studentId] === "ABSENT").length;
  return { total: students.length, present, absent, unmarked: students.length - present - absent };
}

/** The backend rejects a submission that leaves any registered student out, so every one must be marked. */
export function buildMarkPayload(
  offeredCourseId: string,
  classScheduleId: string,
  roster: AttendanceRoster,
  marks: MarkMap
): { ok: true; payload: MarkAttendancePayload } | { ok: false; unmarked: number } {
  const attendances: MarkAttendancePayload["attendances"] = [];
  let unmarked = 0;

  roster.students.forEach((student) => {
    const status = marks[student.studentId];
    if (status) attendances.push({ studentId: student.studentId, status });
    else unmarked += 1;
  });

  if (unmarked > 0 || attendances.length === 0) return { ok: false, unmarked };
  return { ok: true, payload: { offeredCourseId, classScheduleId, attendances } };
}

/** Existing attendance from check-marked, keyed by the internal student id. */
export function marksFromSession(response: CheckMarkedResponse | undefined): Record<string, SessionStatus> {
  const map: Record<string, SessionStatus> = {};
  response?.students.forEach((row) => {
    map[row.student.id] = row.status;
  });
  return map;
}

/** Body for check-marked. Times match how the backend stores them on the session (trimmed, upper-case). */
export const checkBodyFor = (item: ClassScheduleItem, dateKey: string) => ({
  courseId: item.offeredCourse.id,
  sessionDate: dateKey,
  startTime: item.startTime.trim().toUpperCase(),
  endTime: item.endTime.trim().toUpperCase(),
});
