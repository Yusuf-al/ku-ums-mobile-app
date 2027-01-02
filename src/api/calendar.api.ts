import { requestData } from "@/lib/http";
import type { AcademicCalendar } from "@/types/calendar";

export const getAcademicCalendarApi = ({ signal }: { signal?: AbortSignal } = {}) =>
  requestData<AcademicCalendar>("/calendar", { signal });
