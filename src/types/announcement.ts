/** Mirrors ku-ums-frontend types/announcement.types.ts (the parts a recipient sees). */
export type AnnouncementScope = "ADMISSION_SESSION" | "DISCIPLINE" | "SCHOOL" | "UNIVERSITY";
export type AnnouncementAuthority = "STAFF" | "DISCIPLINE_HEAD" | "SCHOOL_DEAN" | "SUPER_ADMIN";

interface Place {
  id: string;
  name: string;
}

/** GET /announcement/feed row: only PUBLISHED announcements for the logged-in user. */
export interface Announcement {
  id: string;
  title: string;
  /** Plain text */
  excerpt: string;
  scope: AnnouncementScope;
  admissionSession: string | null;
  discipline: Place | null;
  school: Place | null;
  status: string;
  author: { name: string; profileImage: string | null; postedAs: AnnouncementAuthority };
  attachmentCount: number;
  publishedAt: string | null;
  createdAt: string;
}

export interface AnnouncementAttachment {
  id: string;
  kind: "DOCUMENT" | "IMAGE";
  fileName: string;
  fileMimeType: string;
  fileSize: number;
}

/** GET /announcement/:id */
export interface AnnouncementDetails extends Announcement {
  /** HTML, cleaned by the backend */
  content: string;
  revision: number;
  attachments: AnnouncementAttachment[];
}

export interface AnnouncementPage {
  data: Announcement[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface AnnouncementQuery {
  scope?: AnnouncementScope;
  searchTerm?: string;
  page?: number;
  limit?: number;
}
