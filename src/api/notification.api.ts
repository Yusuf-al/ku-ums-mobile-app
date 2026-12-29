import { requestData } from "@/lib/http";
import type { NotificationPage } from "@/types/notification";

type Opts = { signal?: AbortSignal };

/** The backend only ever returns the logged-in user's own notifications. */
export const getNotificationsApi = (query: { page: number; limit: number }, { signal }: Opts = {}) =>
  requestData<NotificationPage>("/notification", { query, signal });

export const getUnreadNotificationCountApi = ({ signal }: Opts = {}) =>
  requestData<{ unreadCount: number }>("/notification/unread-count", { signal });

export const markNotificationReadApi = (id: string) =>
  requestData<{ id: string; isRead: boolean }>(`/notification/${encodeURIComponent(id)}/read`, { method: "PATCH" });

export const markAllNotificationsReadApi = () => requestData<{ updatedCount: number }>("/notification/read-all", { method: "PATCH" });
