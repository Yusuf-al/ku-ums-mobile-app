import { addDays, dateKey, formatCalDate, formatMinutes, zonedNow } from "@/lib/datetime";

/** "02:30 PM" in Asia/Dhaka. */
export function formatChatTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return formatMinutes(zonedNow(parsed).minutes);
}

export const chatDayKey = (iso: string): string => {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? "" : zonedNow(parsed).dateKey;
};

/** "Today", "Yesterday", otherwise "Mon, 15 Dec 2025". */
export function chatDayLabel(iso: string, now: Date = new Date()): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const day = zonedNow(parsed);
  const today = zonedNow(now);
  if (day.dateKey === today.dateKey) return "Today";
  if (day.dateKey === dateKey(addDays(today, -1))) return "Yesterday";
  return formatCalDate(day, true);
}

/** Short stamp for the chat list: time today, "Yesterday", or a short date. */
export function chatListStamp(iso: string, now: Date = new Date()): string {
  const label = chatDayLabel(iso, now);
  return label === "Today" ? formatChatTime(iso) : label === "Yesterday" ? label : label.replace(/^\w{3}, /, "");
}
