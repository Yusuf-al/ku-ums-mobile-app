import { formatIsoDate } from "./datetime";
import { toNumber } from "./format";
import type { OfferedCourse } from "@/types/course";
import type { RegistrationTerm } from "@/types/termRegistration";

/** Same options as the web filters. */
export const ACADEMIC_YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"] as const;
export const REGISTRATION_TERMS = ["1st Term", "2nd Term", "Short Term"] as const;

/** Registration is only possible for the current term. */
export const findCurrentTerm = (terms: RegistrationTerm[]) => terms.find((term) => term.isCurrent);

/**
 * Why registration is closed, or null when it is open. Mirrors the web page and
 * the backend: status first, then both dates inclusive in Dhaka time.
 * `today` is a YYYY-MM-DD key in Asia/Dhaka.
 */
export function getClosedReason(term: RegistrationTerm | undefined, today: string): string | null {
  if (!term) return "There is no academic term open for registration.";
  if (term.status !== "REGISTRATION_OPEN") {
    return `Registration for ${term.name} (${term.academicSession}) has ended.`;
  }

  const start = term.registrationStart?.slice(0, 10);
  const end = term.registrationEnd?.slice(0, 10);
  if (!start || !end) return "The registration dates are not set yet.";
  if (today < start) return `Registration starts on ${formatIsoDate(start)}.`;
  if (today > end) return `Registration ended on ${formatIsoDate(end)}.`;
  return null;
}

/** "1st Year · 2nd Term" -> its courses, in study order. Cancelled courses are left out. */
export function groupOfferedCourses(courses: OfferedCourse[]): [string, OfferedCourse[]][] {
  const position = (list: readonly string[], value?: string) => (list.indexOf(value ?? "") + list.length + 1) % (list.length + 1);
  const order = (course: OfferedCourse) =>
    position(ACADEMIC_YEARS, course.academicYear) * 10 + position(REGISTRATION_TERMS, course.academicTerm);

  const groups = new Map<string, OfferedCourse[]>();
  courses
    .filter((course) => course.status !== "CANCELLED")
    .sort((a, b) => order(a) - order(b) || a.course.courseCode.localeCompare(b.course.courseCode))
    .forEach((course) => {
      const label = [course.academicYear, course.academicTerm].filter(Boolean).join(" · ") || "Other courses";
      groups.set(label, [...(groups.get(label) ?? []), course]);
    });
  return [...groups];
}

/** A course with no status is treated as open, like the web. */
export const isOpenForRegistration = (course: OfferedCourse) => !course.status || course.status === "OPEN";

export interface CourseNotice {
  key: "planned" | "in-progress" | "ended";
  title: string;
  message: string;
  items: OfferedCourse[];
}

/** The explanations shown for courses that cannot be registered yet. */
export function buildNotices(courses: OfferedCourse[]): CourseNotice[] {
  const notices: CourseNotice[] = [
    {
      key: "planned",
      title: "These courses are not open yet",
      message: "Your discipline office still has to open them. You can register as soon as their status is Open.",
      items: courses.filter((course) => course.status === "PLANNED"),
    },
    {
      key: "in-progress",
      title: "Registration has closed",
      message: "These courses are already in progress, so their registration window has closed.",
      items: courses.filter((course) => course.status === "IN_PROGRESS"),
    },
    {
      key: "ended",
      title: "Not available for registration",
      message: "These courses are completed or cancelled.",
      items: courses.filter((course) => ["COMPLETED", "CANCELLED"].includes(course.status ?? "")),
    },
  ];
  return notices.filter((notice) => notice.items.length > 0);
}

/**
 * Compulsory open courses are always selected; optional ones follow the
 * student's picks, limited to courses that are still open.
 */
export function selectedCourseIds(openCourses: OfferedCourse[], optionalPicks: string[]): string[] {
  const compulsory = openCourses.filter((course) => course.isCompulsory).map((course) => course.id);
  const optional = optionalPicks.filter((id) => openCourses.some((course) => course.id === id && !course.isCompulsory));
  return [...compulsory, ...optional];
}

export const totalCredits = (openCourses: OfferedCourse[], selectedIds: string[]) =>
  openCourses
    .filter((course) => selectedIds.includes(course.id))
    .reduce((sum, course) => sum + toNumber(course.course.credit), 0);

/** What is still missing before the student can submit (same wording as the web). */
export function missingForSubmit(args: {
  academicYear: string;
  hasTerm: boolean;
  regTerm: string;
  selectedCount: number;
}): string[] {
  const missing: string[] = [];
  if (!args.academicYear) missing.push("academic year");
  if (!args.hasTerm) missing.push("academic session");
  if (!args.regTerm) missing.push("registration term");
  if (args.selectedCount === 0) missing.push("at least one course");
  return missing;
}
