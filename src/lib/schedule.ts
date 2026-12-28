import {
  addDays,
  dateKey,
  toMinutes,
  weekdayIndex,
  zonedNow,
  type CalDate,
  type ZonedNow,
} from "./datetime";
import type { ClassScheduleItem } from "@/types/schedule";
import type { RegisteredCourse } from "@/types/course";

export type ClassState = "ongoing" | "upcoming" | "ended" | "scheduled";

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
}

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
  instructors: Map<string, string[]>
): ClassOccurrence | null {
  const start = toMinutes(item.startTime);
  const end = toMinutes(item.endTime);
  if (start === null || end === null) return null;

  const isToday = dateKey(date) === now.dateKey;

  return {
    key: `${item.id}-${dateKey(date)}`,
    scheduleId: item.id,
    offeredCourseId: item.offeredCourse.id,
    courseCode: item.offeredCourse.course.courseCode,
    title: item.offeredCourse.course.title,
    startMinutes: start,
    endMinutes: end,
    date,
    isToday,
    room: buildRoomLabel(item.classroom),
    instructors: instructors.get(item.offeredCourse.id) ?? [],
    state: stateFor(isToday, now, start, end),
  };
}

/** Classes that happen on a specific calendar date, in time order. */
export function classesOnDate(
  schedules: ClassScheduleItem[],
  date: CalDate,
  now: ZonedNow,
  instructors: Map<string, string[]>
): ClassOccurrence[] {
  return schedules
    .filter((item) => item.isActive !== false && weekdayIndex(item.day) === date.weekday)
    .map((item) => toOccurrence(item, date, now, instructors))
    .filter((item): item is ClassOccurrence => item !== null)
    .sort((a, b) => a.startMinutes - b.startMinutes);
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
