import { useEffect } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getNotificationsApi,
  getUnreadNotificationCountApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from "@/api/notification.api";
import { getChatSocket } from "@/lib/chat/socket";

/** Both start with "notifications", so one invalidation covers them (same keys as the web app). */
export const notificationKeys = {
  all: ["notifications"] as const,
  unread: ["notifications", "unread"] as const,
  list: ["notifications", "list"] as const,
};

const PAGE_SIZE = 15;
const POLL_MS = 30_000;

/**
 * For the bell badge. The backend tells connected apps with "notification:changed" on the same
 * connection the course chat uses; polling every 30 s covers a phone that is not connected
 * (for example when the backend runs on a host without Socket.IO), and focus refetches on return.
 */
export function useUnreadNotificationCount() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getChatSocket();
    const refresh = () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    socket.on("connect", refresh);
    socket.on("notification:changed", refresh);
    return () => {
      socket.off("connect", refresh);
      socket.off("notification:changed", refresh);
    };
  }, [queryClient]);

  return useQuery({
    queryKey: notificationKeys.unread,
    queryFn: async ({ signal }) => (await getUnreadNotificationCountApi({ signal })).unreadCount,
    refetchInterval: POLL_MS,
  });
}

/** Mounted with the notifications screen only. */
export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list,
    queryFn: ({ pageParam, signal }) => getNotificationsApi({ page: pageParam, limit: PAGE_SIZE }, { signal }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page * meta.limit < meta.total ? meta.page + 1 : undefined),
    staleTime: 0,
    gcTime: 0, // opening it again starts at the newest page
    retry: false,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: markNotificationReadApi,
    onSettled: () => void qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsReadApi,
    onSettled: () => void qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
