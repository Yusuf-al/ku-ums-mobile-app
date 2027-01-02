import { useQuery } from "@tanstack/react-query";
import { getAcademicCalendarApi } from "@/api/calendar.api";

export const useAcademicCalendar = () =>
  useQuery({
    queryKey: ["calendar", "days"] as const,
    queryFn: ({ signal }) => getAcademicCalendarApi({ signal }),
    staleTime: 10 * 60_000,
  });
