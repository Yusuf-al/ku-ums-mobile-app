export type DayOfWeek =
  | "SUNDAY"
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY";

export interface ChangeRoom {
  id: string;
  roomNo: string;
  floorNo?: number | string;
  academicBuilding?: { name: string; location?: string };
}

/** One class on one date that its teacher cancelled or moved. Dates are YYYY-MM-DD. */
export interface ClassChange {
  id: string;
  /** The date of the weekly class */
  date: string;
  status: "CANCELLED" | "MOVED";
  newDate: string | null;
  newStartTime: string | null;
  newEndTime: string | null;
  note: string | null;
  newClassroom: ChangeRoom | null;
}

export interface FreeTime {
  startTime: string;
  endTime: string;
  rooms: ChangeRoom[];
}

/** GET /class-schedule/:id/dates/:date/free-times */
export interface FreeTimes {
  date: string;
  /** Why nothing is free, or null */
  reason: string | null;
  times: FreeTime[];
}

export interface ClassChangeResult {
  /** Null when the class was put back */
  change: ClassChange | null;
  notifiedCount: number;
}

/** GET /class-schedule/student/my-class-schedule */
export interface ClassScheduleItem {
  id: string;
  day: DayOfWeek | string;
  /** "01:00 PM", "13:00" or an ISO time-of-day. Parse with toMinutes(). */
  startTime: string;
  endTime: string;
  isActive?: boolean;
  /** Missing on a server without class changes */
  changes?: ClassChange[];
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
