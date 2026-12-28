export type DayOfWeek =
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

/** GET /class-schedule/student/my-class-schedule */
export interface ClassScheduleItem {
  id: string;
  day: DayOfWeek | string;
  /** "01:00 PM", "13:00" or an ISO time-of-day. Parse with toMinutes(). */
  startTime: string;
  endTime: string;
  isActive?: boolean;
  classroom?: {
    id?: string;
    roomNo: string;
    floorNo?: number | string;
    title?: string;
    academicBuilding?: { name: string; location?: string };
  };
  offeredCourse: {
    id: string;
    academicTerm?: string;
    academicYear?: string;
    status?: string;
    course: {
      id?: string;
      courseCode: string;
      title: string;
      credit: string | number;
    };
    instructorIds?: string[];
  };
}
