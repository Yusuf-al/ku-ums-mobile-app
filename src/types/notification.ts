/** Mirrors ku-ums-frontend types/notification.types.ts. */
export type NotificationType =
  | "ANNOUNCEMENT_APPROVAL_NEEDED"
  | "ANNOUNCEMENT_APPROVED"
  | "ANNOUNCEMENT_REJECTED"
  | "ANNOUNCEMENT_PUBLISHED"
  | "RESULTS_FINALIZED"
  | "RESULTS_SUBMITTED"
  | "RESULTS_PUBLISHED"
  | "ASSESSMENT_CREATED"
  | "ASSESSMENT_UPDATED"
  | "EXAM_ROUTINE_PUBLISHED"
  | "EXAM_ROUTINE_CHANGED"
  | "REGISTRATION_OPENED"
  | "REGISTRATION_APPROVED"
  | "REGISTRATION_REJECTED"
  | "CLASS_CANCELLED"
  | "CLASS_MOVED"
  | "CLASS_RESTORED";

export interface AppNotification {
  id: string;
  /** The backend may send a type that this app version does not know yet. */
  type: NotificationType | (string & {});
  title: string;
  message: string;
  /** A page inside the user's own web portal, e.g. "/announcements?id=..." */
  link: string;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPage {
  data: AppNotification[];
  unreadCount: number;
  meta: { page: number; limit: number; total: number };
}
