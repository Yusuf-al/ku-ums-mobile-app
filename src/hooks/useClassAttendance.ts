import { useMemo } from "react";
import { useAverageAttendance, useDailyAttendance } from "@/hooks/queries";
import { buildAttendanceMap, buildSessionLookup, findCourseAttendance, sessionStatusFor } from "@/lib/attendance";
import type { ZonedNow } from "@/lib/datetime";
import { takesPlace, type ClassOccurrence } from "@/lib/schedule";
import type { CourseAttendanceSummary } from "@/components/schedule/ClassCard";

/** Everything a class card needs to show attendance: per-date status and per-course percentage. */
export function useClassAttendance() {
  const daily = useDailyAttendance();
  const average = useAverageAttendance();

  const sessions = useMemo(() => buildSessionLookup(daily.data), [daily.data]);
  const courses = useMemo(() => buildAttendanceMap(average.data?.courses), [average.data]);

  /** Present / Absent / Not marked yet for this class on its date (null for future dates). */
  const statusFor = (item: ClassOccurrence, now: ZonedNow): string | null =>
    daily.data && takesPlace(item) ? sessionStatusFor(sessions, item.scheduleId, item.date, now) : null;

  /** Course-wide percentage; hidden until the attendance summary has loaded. */
  const summaryFor = (courseCode: string): CourseAttendanceSummary | null => {
    if (!average.data) return null;
    const match = findCourseAttendance(courses, courseCode);
    return {
      percentage: match?.attendancePercentage ?? null,
      conducted: match?.totalConductedLectures ?? 0,
    };
  };

  return { daily, average, statusFor, summaryFor };
}
