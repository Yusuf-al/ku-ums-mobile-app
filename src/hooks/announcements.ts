import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { getAnnouncementApi, getAnnouncementFeedApi } from "@/api/announcement.api";
import type { AnnouncementScope } from "@/types/announcement";

export const announcementKeys = {
  all: ["announcements"] as const,
  latest: ["announcements", "latest"] as const,
  feed: (scope: AnnouncementScope | null, search: string) => ["announcements", "feed", scope, search] as const,
  detail: (id: string) => ["announcements", "detail", id] as const,
};

export const LATEST_COUNT = 3;
const PAGE_SIZE = 10;

/** The newest few, for Home (same as the web dashboard card: limit 3). */
export const useLatestAnnouncements = () =>
  useQuery({
    queryKey: announcementKeys.latest,
    queryFn: ({ signal }) => getAnnouncementFeedApi({ limit: LATEST_COUNT }, { signal }),
    select: (page) => page.data,
  });

export function useAnnouncementFeed(scope: AnnouncementScope | null, search: string) {
  return useInfiniteQuery({
    queryKey: announcementKeys.feed(scope, search),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getAnnouncementFeedApi(
        { page: pageParam, limit: PAGE_SIZE, scope: scope ?? undefined, searchTerm: search || undefined },
        { signal }
      ),
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
  });
}

export const useAnnouncement = (id: string) =>
  useQuery({
    queryKey: announcementKeys.detail(id),
    queryFn: ({ signal }) => getAnnouncementApi(id, { signal }),
    enabled: !!id,
  });
