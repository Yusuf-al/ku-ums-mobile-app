import { requestData } from "@/lib/http";
import type { AnnouncementDetails, AnnouncementPage, AnnouncementQuery } from "@/types/announcement";

type Opts = { signal?: AbortSignal };

/** The mobile app only reads announcements; posting and approving stay on the web portal. */
export const getAnnouncementFeedApi = (query: AnnouncementQuery, { signal }: Opts = {}) =>
  requestData<AnnouncementPage>("/announcement/feed", { query: { ...query }, signal });

export const getAnnouncementApi = (id: string, { signal }: Opts = {}) =>
  requestData<AnnouncementDetails>(`/announcement/${id}`, { signal });
