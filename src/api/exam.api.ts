import { requestData } from "@/lib/http";
import { asArray } from "@/lib/format";
import type { ExamRoutineItem } from "@/types/exam";

/** Published exams for the student's registered courses (backend orders them by date and time). */
export const getMyExamRoutineApi = async ({ signal }: { signal?: AbortSignal } = {}) =>
  asArray<ExamRoutineItem>(await requestData<unknown>("/exam/my-routine", { signal }));
