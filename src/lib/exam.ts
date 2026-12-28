import { MONTHS_SHORT, WEEKDAYS_SHORT, toMinutes, type ZonedNow } from "./datetime";
import { titleCase } from "./format";
import type { ExamRoutineItem } from "@/types/exam";

/** "2027-01-10" -> "Sun, 10 Jan 2027", worked out by hand so no time zone can shift it. */
export function formatExamDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
  return `${WEEKDAYS_SHORT[weekday]}, ${day} ${MONTHS_SHORT[month]} ${year}`;
}

export const examTypeLabel = (type?: string | null) => titleCase(type);

export const sortExams = (items: ExamRoutineItem[]) =>
  [...items].sort(
    (a, b) =>
      a.examDate.localeCompare(b.examDate) || (toMinutes(a.startTime) ?? 0) - (toMinutes(b.startTime) ?? 0)
  );

export function groupExamsByDate(items: ExamRoutineItem[]): [string, ExamRoutineItem[]][] {
  const groups = new Map<string, ExamRoutineItem[]>();
  sortExams(items).forEach((item) => groups.set(item.examDate, [...(groups.get(item.examDate) ?? []), item]));
  return [...groups];
}

/** An exam that has not finished yet, in Asia/Dhaka time. */
export function isUpcomingExam(item: ExamRoutineItem, now: ZonedNow): boolean {
  if (item.examDate > now.dateKey) return true;
  if (item.examDate < now.dateKey) return false;
  const end = toMinutes(item.endTime);
  return end === null ? true : end > now.minutes;
}

export const upcomingExams = (items: ExamRoutineItem[], now: ZonedNow) =>
  sortExams(items).filter((item) => isUpcomingExam(item, now));

/** Whole days from today to the exam date (0 = today). */
export function daysUntilExam(examDate: string, now: ZonedNow): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(examDate);
  if (!match) return 0;
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = Date.UTC(now.year, now.month, now.day);
  return Math.round((target - today) / 86_400_000);
}

export function countdownLabel(examDate: string, now: ZonedNow): string {
  const days = daysUntilExam(examDate, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

