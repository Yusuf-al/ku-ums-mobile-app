import {
  addDays,
  dateKey,
  formatDateKey,
  formatTime,
  toMinutes,
  weekdayIndex,
  zonedNow,
  type CalDate,
  type ZonedNow,
} from "./datetime";
import type { ClassChange, ClassScheduleItem } from "@/types/schedule";
import type { RegisteredCourse } from "@/types/course";

export type ClassState = "ongoing" | "upcoming" | "ended" | "scheduled";

/** CANCELLED and MOVED_AWAY: there is no class at this time. MOVED_HERE: it is normally at another time. */
export type ClassNotice = "CANCELLED" | "MOVED_AWAY" | "MOVED_HERE";

export interface ClassOccurrence {
  key: string;
  scheduleId: string;
  offeredCourseId: string;
  courseCode: string;
  title: string;
  startMinutes: number;
  endMinutes: number;
  date: CalDate;
  isToday: boolean;
  room: string;
  instructors: string[];
  state: ClassState;
  /** Only when the teacher cancelled or moved this class */
  notice: ClassNotice | null;
  change: ClassChange | null;
  /** YYYY-MM-DD of the weekly class, also when it was moved to another day */
  originalDate: string;
}

/** False when the class was cancelled or moved away */
export const takesPlace = ({ notice }: Pick<ClassOccurrence, "notice">) => notice !== "CANCELLED" && notice !== "MOVED_AWAY";

export const buildRoomLabel = (classroom: ClassScheduleItem["classroom"]): string => {
  if (!classroom) return "";
  return [classroom.academicBuilding?.name, classroom.title || classroom.roomNo]
    .filter(Boolean)
    .join(" · ");
};

/** offeredCourseId -> instructor names, taken from the registered courses. */
export function buildInstructorMap(courses: RegisteredCourse[]): Map<string, string[]> {
  return new Map(
    courses.map((course) => [
      course.id,
      (course.instructors ?? []).map((instructor) => instructor.name).filter(Boolean),
    ])
  );
}

function stateFor(isToday: boolean, now: ZonedNow, start: number, end: number): ClassState {
  if (!isToday) return "scheduled";
  if (now.minutes >= end) return "ended";
  if (now.minutes >= start) return "ongoing";
  return "upcoming";
}

function toOccurrence(
  item: ClassScheduleItem,
  date: CalDate,
  now: ZonedNow,
  instructors: Map<string, string[]>,
  notice: ClassNotice | null,
  change: ClassChange | null
): ClassOccurrence | null {
  const moved = notice === "MOVED_HERE" ? change : null;
  const start = toMinutes(moved?.newStartTime ?? item.startTime);
  const end = toMinutes(moved?.newEndTime ?? item.endTime);
  if (start === null || end === null) return null;

  const isToday = dateKey(date) === now.dateKey;

  return {
    key: `${item.id}-${dateKey(date)}${moved ? "-moved" : ""}`,
    scheduleId: item.id,
    offeredCourseId: item.offeredCourse.id,
    courseCode: item.offeredCourse.course.courseCode,
    title: item.offeredCourse.course.title,
    startMinutes: start,
    endMinutes: end,
    date,
    isToday,
    room: buildRoomLabel(moved?.newClassroom ?? item.classroom),
    instructors: instructors.get(item.offeredCourse.id) ?? [],
    state: stateFor(isToday, now, start, end),
    notice,
    change,
    originalDate: change?.date ?? dateKey(date),
  };
}

/** Classes of a specific calendar date in time order, with the ones cancelled or moved for it. */
export function classesOnDate(
  schedules: ClassScheduleItem[],
  date: CalDate,
  now: ZonedNow,
  instructors: Map<string, string[]>
): ClassOccurrence[] {
  const key = dateKey(date);

  return schedules
    .filter((item) => item.isActive !== false)
    .flatMap((item) => {
      const changes = item.changes ?? [];
      const result: (ClassOccurrence | null)[] = [];
      if (weekdayIndex(item.day) === date.weekday) {
        const change = changes.find((c) => c.date === key) ?? null;
        const notice = !change ? null : change.status === "CANCELLED" ? "CANCELLED" : "MOVED_AWAY";
        result.push(toOccurrence(item, date, now, instructors, notice, change));
      }
      changes
        .filter((c) => c.status === "MOVED" && c.newDate === key)
        .forEach((c) => result.push(toOccurrence(item, date, now, instructors, "MOVED_HERE", c)));
      return result;
    })
    .filter((item): item is ClassOccurrence => item !== null)
    .sort((a, b) => a.startMinutes - b.startMinutes);
}

/** The normal week, without what was changed for single dates */
export const weeklyClasses = (schedules: ClassScheduleItem[]) => schedules.map((item) => ({ ...item, changes: [] }));

/** "Cancelled by the teacher", "Moved to Sun, 10 Jan, 02:00 PM" or "Moved here from Mon, 4 Jan" */
export function changeText({ notice, change }: Pick<ClassOccurrence, "notice" | "change">): string {
  if (!notice || !change) return "";
  if (notice === "CANCELLED") return "Cancelled by the teacher";
  if (notice === "MOVED_AWAY") {
    const day = change.newDate === change.date ? "" : `${formatDateKey(change.newDate)}, `;
    const room = change.newClassroom ? `, room ${change.newClassroom.roomNo}` : "";
    return `Moved to ${day}${formatTime(change.newStartTime)}${room}`;
  }
  return change.newDate === change.date
    ? "New time for this date"
    : `Moved here from ${formatDateKey(change.date)}`;
}

const STATE_ORDER: Record<ClassState, number> = { ongoing: 0, upcoming: 1, scheduled: 2, ended: 3 };

/** Today's classes: ongoing first, then upcoming, then ended. */
export function todaysClasses(
  schedules: ClassScheduleItem[],
  now: ZonedNow,
  instructors: Map<string, string[]>
): ClassOccurrence[] {
  return classesOnDate(schedules, now, now, instructors).sort(
    (a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.startMinutes - b.startMinutes
  );
}

/**
 * Next classes that have not finished yet, looking ahead `horizonDays`.
 * The schedule repeats weekly, so occurrences are generated per date.
 */
export function upcomingOccurrences(
  schedules: ClassScheduleItem[],
  nowDate: Date,
  instructors: Map<string, string[]>,
  options: { limit?: number; horizonDays?: number } = {}
): ClassOccurrence[] {
  const { limit = 20, horizonDays = 7 } = options;
  const now = zonedNow(nowDate);
  const result: ClassOccurrence[] = [];

  for (let offset = 0; offset <= horizonDays && result.length < limit; offset += 1) {
    const date = addDays(now, offset);
    const day = classesOnDate(schedules, date, now, instructors).filter(
      (item) => offset > 0 || item.state !== "ended"
    );
    result.push(...day);
  }

  return result.slice(0, limit);
}

export function dayLabel(date: CalDate, now: ZonedNow): string {
  if (dateKey(date) === now.dateKey) return "Today";
  if (dateKey(date) === dateKey(addDays(now, 1))) return "Tomorrow";
  return "";
}
