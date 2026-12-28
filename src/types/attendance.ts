/** GET /attendance/daily-attendance */
export interface DailyAttendance {
  status: string; // PRESENT | ABSENT | LATE | ...
  classSession: {
    sessionDate: string;
    startTime: string;
    endTime: string;
    classSchedule: {
      id: string;
      day: string;
      startTime: string;
      endTime: string;
      offeredCourse: { id: string; course: { title: string; courseCode?: string } };
    };
  };
}

export interface CourseAttendance {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  totalConductedLectures: number;
  totalPresent: number;
  totalAbsent: number;
  attendancePercentage: number | null;
}

/** GET /attendance/average-attendance */
export interface AverageAttendance {
  studentId: string;
  studentCode: string;
  overall: {
    totalCourses: number;
    totalConductedLectures: number;
    totalPresent: number;
    totalAbsent: number;
    attendancePercentage: number | null;
  };
  courses: CourseAttendance[];
}
