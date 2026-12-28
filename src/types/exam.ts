/** One row of GET /exam/my-routine (published exams of the current term). */
export interface ExamRoutineItem {
  examSessionId: string;
  examType: string; // MIDTERM | FINAL | QUIZ | LAB | VIVA | IMPROVEMENT
  examDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm, Bangladesh time
  endTime: string;
  room: { buildingNumber: string; roomNumber: string };
  course: { courseCode: string; title: string };
  discipline: { name: string; code?: string };
}
