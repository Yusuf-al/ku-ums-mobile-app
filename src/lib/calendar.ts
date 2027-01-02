import { addDays, dateKey, parseDateKey, type CalDate, type ZonedNow } from "./datetime";
import { examTypeLabel } from "./exam";
import type { CalendarDay } from "@/types/calendar";
import type { ExamRoutineItem } from "@/types/exam";

/** MY_EXAM is an exam of the student themself, from the exam routine. */
export type CalendarEventType = "HOLIDAY" | "EXAM_DAY" | "MY_EXAM";

export interface CalendarEvent {
  key: string;
  date: string;
  type: CalendarEventType;
  title: string;
  /** For example the time of an exam */
  detail?: string;
}

export function calendarEvents(days: CalendarDay[], exams: ExamRoutineItem[]): CalendarEvent[] {
  return [
    ...days.map((day): CalendarEvent => ({
      key: `${day.date}-${day.type}`,
      date: day.date,
      type: day.type,
      title: day.title || (day.type === "HOLIDAY" ? "Holiday" : "Exam day"),
    })),
    ...exams.map((exam): CalendarEvent => ({
      key: `${exam.examSessionId}-${exam.course.courseCode}`,
      date: exam.examDate,
      type: "MY_EXAM",
      title: `${exam.course.courseCode} ${examTypeLabel(exam.examType)} exam`,
      detail: `${exam.startTime} - ${exam.endTime}, room ${exam.room.roomNumber}`,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export function groupByDate(events: CalendarEvent[]): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  events.forEach((event) => map.set(event.date, [...(map.get(event.date) ?? []), event]));
  return map;
}

/** Whole weeks, Sunday first, that hold the month. `month` is "2027-01". */
export function monthWeeks(month: string): CalDate[][] {
  const first = parseDateKey(`${month}-01`)!;
  const start = addDays(first, -first.weekday);
  const daysInMonth = new Date(Date.UTC(first.year, first.month + 1, 0)).getUTCDate();
  const weeks = Math.ceil((first.weekday + daysInMonth) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

export const monthOf = (date: CalDate) => dateKey(date).slice(0, 7);

export function shiftMonth(month: string, by: number): string {
  const first = parseDateKey(`${month}-01`)!;
  return new Date(Date.UTC(first.year, first.month + by, 1)).toISOString().slice(0, 7);
}

export const comingEvents = (events: CalendarEvent[], now: ZonedNow) => events.filter((event) => event.date >= now.dateKey);
