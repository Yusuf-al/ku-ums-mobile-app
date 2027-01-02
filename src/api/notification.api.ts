import type { AlertKind, Tone } from "@/lib/tones";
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

export interface PushDevice {
  token: string;
  /** Null = no sound */
  messageTone: Tone | null;
  alertTone: Tone | null;
  vibrate: boolean;
  mutedKinds: AlertKind[];
}

/** Also moves the phone to this user when somebody else was signed in on it before. */
export const savePushDeviceApi = (device: PushDevice) => requestData<unknown>("/notification/device", { method: "PUT", body: device });

export const removePushDeviceApi = (token: string) => requestData<unknown>("/notification/device", { method: "DELETE", body: { token } });
