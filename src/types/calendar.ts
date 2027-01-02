export type CalendarDayType = "HOLIDAY" | "EXAM_DAY";

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string;
  type: CalendarDayType;
  title: string | null;
}

/** GET /calendar */
export interface AcademicCalendar {
  term: { name: string; startDate: string; endDate: string | null } | null;
  days: CalendarDay[];
}
