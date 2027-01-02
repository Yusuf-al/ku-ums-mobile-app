import { env } from "@/config/env";

const OFFSET_MS = env.utcOffsetMinutes * 60_000;

export const WEEKDAYS_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
export const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** A calendar date in the university's time zone (no time component). */
export interface CalDate {
  year: number;
  month: number; // 0-11
  day: number;
  weekday: number; // 0 = Sunday
}

export interface ZonedNow extends CalDate {
  minutes: number; // minutes since local midnight
  dateKey: string; // YYYY-MM-DD
}

const pad = (value: number) => String(value).padStart(2, "0");

export const dateKey = (d: CalDate) => `${d.year}-${pad(d.month + 1)}-${pad(d.day)}`;

/** The current moment expressed in Asia/Dhaka. */
export function zonedNow(now: Date = new Date()): ZonedNow {
  const shifted = new Date(now.getTime() + OFFSET_MS);
  const base: CalDate = {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
  return {
    ...base,
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    dateKey: dateKey(base),
  };
}

/** Calendar date `offset` days away from `from`. */
export function addDays(from: CalDate, offset: number): CalDate {
  const d = new Date(Date.UTC(from.year, from.month, from.day + offset));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
  };
}

/** Sunday-first week containing `from`, shifted by `weekOffset` weeks. */
export function weekDates(from: CalDate, weekOffset = 0): CalDate[] {
  const sunday = addDays(from, -from.weekday + weekOffset * 7);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
}

export const sameDate = (a: CalDate, b: CalDate) =>
  a.year === b.year && a.month === b.month && a.day === b.day;

/** "2027-01-10" -> CalDate, worked out by hand so no time zone can shift it. */
export function parseDateKey(key?: string | null): CalDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(key ?? "");
  if (!match) return null;
  return addDays({ year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]), weekday: 0 }, 0);
}

/** "2027-01-10" -> "Sun, 10 Jan" */
export function formatDateKey(key?: string | null, withYear = false): string {
  const date = parseDateKey(key);
  return date ? formatCalDate(date, withYear) : (key ?? "-");
}

/** "Mon, 16 Dec" */
export function formatCalDate(d: CalDate, withYear = false): string {
  const base = `${WEEKDAYS_SHORT[d.weekday]}, ${d.day} ${MONTHS_SHORT[d.month]}`;
  return withYear ? `${base} ${d.year}` : base;
}

/** ISO string -> CalDate in Asia/Dhaka. */
export function isoToCalDate(iso?: string | null): CalDate | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return zonedNow(parsed);
}

/** "12 Dec 2025" */
export function formatIsoDate(iso?: string | null): string {
  const d = isoToCalDate(iso);
  return d ? `${d.day} ${MONTHS_SHORT[d.month]} ${d.year}` : "-";
}

/** "12 Dec, 11:30 AM" */
export function formatIsoDateTime(iso?: string | null): string {
  const parsed = iso ? new Date(iso) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) return "-";
  const z = zonedNow(parsed);
  return `${z.day} ${MONTHS_SHORT[z.month]}, ${formatMinutes(z.minutes)}`;
}

/** Index of the weekday named by "MONDAY", "Mon", "monday " ... or -1. */
export function weekdayIndex(day?: string | null): number {
  if (!day) return -1;
  const key = day.trim().slice(0, 3).toLowerCase();
  return WEEKDAYS_SHORT.findIndex((name) => name.toLowerCase() === key);
}

/**
 * Minutes since midnight. Accepts "09:30", "09:30:00", "9:30 AM" and ISO
 * strings such as "1970-01-01T09:30:00.000Z" (Prisma `Time` columns, which
 * carry the clock time in UTC).
 */
export function toMinutes(value?: string | null): number | null {
  if (!value) return null;

  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? null
      : date.getUTCHours() * 60 + date.getUTCMinutes();
  }

  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === "PM" && hours < 12) hours += 12;
  if (meridiem === "AM" && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

/** 780 -> "01:00 PM" */
export function formatMinutes(total: number): string {
  const hours24 = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  const meridiem = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return `${pad(hours12)}:${pad(minutes)} ${meridiem}`;
}

/** Normalises any accepted time string for display; falls back to the raw text. */
export function formatTime(value?: string | null): string {
  const minutes = toMinutes(value);
  return minutes === null ? (value ?? "-") : formatMinutes(minutes);
}

export function formatTimeRange(start?: string | null, end?: string | null): string {
  return `${formatTime(start)} - ${formatTime(end)}`;
}

export function greetingFor(minutes: number): string {
  if (minutes < 12 * 60) return "Good morning";
  if (minutes < 17 * 60) return "Good afternoon";
  return "Good evening";
}
