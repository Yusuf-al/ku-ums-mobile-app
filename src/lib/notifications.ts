import type { Ionicons } from "@expo/vector-icons";
import type { UserRole } from "@/types/auth";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

/** Icons per type, like the web notification item. Unknown types fall back to a megaphone. */
const ICONS: Record<string, IconName> = {
  ANNOUNCEMENT_APPROVAL_NEEDED: "person-circle-outline",
  ANNOUNCEMENT_APPROVED: "checkmark-circle-outline",
  ANNOUNCEMENT_REJECTED: "close-circle-outline",
  ANNOUNCEMENT_PUBLISHED: "megaphone-outline",
  RESULTS_FINALIZED: "school-outline",
  RESULTS_SUBMITTED: "school-outline",
  RESULTS_PUBLISHED: "school-outline",
  ASSESSMENT_CREATED: "clipboard-outline",
  ASSESSMENT_UPDATED: "clipboard-outline",
  EXAM_ROUTINE_PUBLISHED: "calendar-outline",
  EXAM_ROUTINE_CHANGED: "calendar-outline",
  REGISTRATION_OPENED: "calendar-outline",
  REGISTRATION_APPROVED: "checkmark-circle-outline",
  REGISTRATION_REJECTED: "close-circle-outline",
  CLASS_CANCELLED: "close-circle-outline",
  CLASS_MOVED: "calendar-outline",
  CLASS_RESTORED: "checkmark-circle-outline",
};

export const notificationIcon = (type: string): IconName => ICONS[type] ?? "megaphone-outline";

export type NotificationTarget =
  /** A screen of this app. */
  | { kind: "app"; href: string }
  /** Handled only on the web portal (approval queues and the like). */
  | { kind: "web"; url: string | null };

/** The web portal's dashboard path per role (same as the web header's `basePath`). */
const WEB_BASE: Partial<Record<UserRole, string>> = { STUDENT: "/student/dashboard", TEACHER: "/teacher/dashboard" };

const origin = (url: string) => url.match(/^https?:\/\/[^/]+/)?.[0] ?? null;

/**
 * Turns the backend's `link` (a page inside the user's own web portal) into a screen of this app.
 * Pages that exist only on the web open there.
 */
export function resolveNotificationTarget(link: string, role: UserRole | null, portalLoginUrl: string): NotificationTarget {
  const [path, query = ""] = link.split("?");
  const params = new URLSearchParams(query);
  const web = (): NotificationTarget => {
    const site = origin(portalLoginUrl);
    const base = role ? WEB_BASE[role] : undefined;
    return { kind: "web", url: site && base ? `${site}${base}${link}` : null };
  };

  if (path === "/announcements") {
    const id = params.get("id");
    // The approvals queue is a web page; everything else is one announcement or the list.
    if (params.get("tab") === "approvals") return web();
    return { kind: "app", href: id ? `/announcements/${encodeURIComponent(id)}` : "/announcements" };
  }

  if (role === "STUDENT") {
    if (path === "/results") return { kind: "app", href: "/results" };
    if (path === "/assessments") return { kind: "app", href: "/assessments" };
    if (path === "/exam-routine") return { kind: "app", href: "/exam-routine" };
    if (path === "/term-registration") return { kind: "app", href: "/term-registration" };
    if (path === "/schedule") return { kind: "app", href: "/schedule" };
    if (path === "/attendance") return { kind: "app", href: "/attendance" };
    if (path === "/my-courses") return { kind: "app", href: "/courses" };
  }
  if (role === "TEACHER" && path === "/schedule") return { kind: "app", href: "/teacher/schedule" };
  if (role === "TEACHER" && path === "/assessments") return { kind: "app", href: "/teacher/assessments" };

  return web();
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago", then the date. */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return "";
  const diff = Math.max(0, now - time);
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (diff < MINUTE) return "just now";
  if (diff < HOUR) return plural(Math.floor(diff / MINUTE), "minute");
  if (diff < DAY) return plural(Math.floor(diff / HOUR), "hour");
  if (diff < 7 * DAY) return plural(Math.floor(diff / DAY), "day");
  const date = new Date(time + 6 * HOUR); // Asia/Dhaka, the app's one time zone
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${date.getUTCDate()} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export const unreadBadge = (count: number) => (count > 99 ? "99+" : String(count));
